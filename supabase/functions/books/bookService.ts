import type { Book, BookDetails, BookList, DetailRef, DetailsRequest, EditionRef, LookupRequest, RegisteredEdition, RegisterRequest, SearchRequest } from './contract.ts';
import { bookListSchema } from './contract.ts';
import { BookApiError } from './errors.ts';
import type { NationalLibrarySource } from './nationalLibrary.ts';
import type { Yes24Source } from './yes24.ts';

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** 만료된 캐시는 한 시간마다 지운다. 지워질 때까지 합쳐도 하루를 넘지 않게 한다. */
const CACHE_TTL = 22 * HOUR;

const REQUESTS_PER_USER_MINUTE = 40;
/** 한 사람이 서비스 전체의 하루 한도를 다 쓰지 못하게 한다. */
const UPSTREAM_PER_USER_DAY = 500;
/** 예스24 기본 한도는 초당 10회, 하루 20,000회다. 초 경계에 앞뒤로 몰려도 초당 10회를 넘지 않게 절반으로 잡는다. */
const YES24_PER_SECOND = 5;
const YES24_PER_DAY = 19_000;
const ISBN_LOOKUP_COST = 2;
const BURST_ATTEMPTS = 3;
const BURST_WAIT_MS = 700;
const DETAIL_CONCURRENCY = 3;

/** 서재를 많이 보는 사람이 그날 검색을 못 하게 되지 않도록 하루 한도를 따로 센다. */
const searchBucket = (userId: string) => `user:${userId}:day`;
const detailsBucket = (userId: string) => `user:${userId}:details-day`;

type Found = { items: Book[]; hasMore: boolean; failure?: unknown };

export type BookServiceDeps = {
  yes24: Yes24Source | null;
  nationalLibrary: NationalLibrarySource | null;
  cache: { get(key: string): Promise<unknown>; set(key: string, value: unknown, ttlSeconds: number): Promise<void> };
  /** 모의 서점과 실제 서점의 결과가 섞이지 않게 캐시를 나눈다. */
  cacheNamespace: 'live' | 'mock';
  takeQuota(bucket: string, windowSeconds: number, limit: number, cost: number): Promise<boolean>;
  editions: { find(ref: EditionRef): Promise<string | null>; save(edition: EditionRef & { isbn13: string | null }): Promise<string> };
  logError(message: string, error: unknown): void;
  wait(ms: number): Promise<void>;
};

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const normalizeQuery = (query: string) => query.normalize('NFC').trim().replace(/\s+/g, ' ');

export function createBookService(deps: BookServiceDeps) {
  const { yes24, nationalLibrary, cache, cacheNamespace, takeQuota, editions, logError, wait } = deps;

  const assertUserCanRequest = async (userId: string) => {
    const isAllowed = await takeQuota(`user:${userId}:minute`, MINUTE, REQUESTS_PER_USER_MINUTE, 1);
    if (!isAllowed) throw new BookApiError('rate_limited', '사용자 분당 한도 초과');
  };

  const readCache = async (key: string): Promise<BookList | null> => {
    try {
      const parsed = bookListSchema.safeParse(await cache.get(key));
      return parsed.success ? parsed.data : null;
    } catch (error) {
      logError('캐시 읽기 실패', error);
      return null;
    }
  };

  const writeCache = async (key: string, value: BookList) => {
    try {
      await cache.set(key, value, value.items.length > 0 ? CACHE_TTL : HOUR);
    } catch (error) {
      logError('캐시 쓰기 실패', error);
    }
  };

  /** 초당 한도는 금방 풀리므로, 동시에 몰린 요청은 바로 실패시키지 않고 잠깐 기다린다. */
  const takeBurstQuota = async (cost: number): Promise<boolean> => {
    for (let attempt = 1; attempt <= BURST_ATTEMPTS; attempt += 1) {
      if (await takeQuota('yes24:second', 1, YES24_PER_SECOND, cost)) return true;
      if (attempt < BURST_ATTEMPTS) await wait(BURST_WAIT_MS);
    }
    return false;
  };

  const askYes24 = async <T>(cost: number, ask: (source: Yes24Source) => Promise<T>): Promise<T> => {
    if (!yes24) throw new BookApiError('not_configured', '예스24 키 없음');
    const isAllowed = await takeBurstQuota(cost) && await takeQuota('yes24:day', DAY, YES24_PER_DAY, cost);
    if (!isAllowed) throw new BookApiError('busy', '예스24 전체 한도 초과');
    return ask(yes24);
  };

  /** 예스24에 없거나 예스24가 멈추면 도서관에서 찾는다. 어느 한쪽이라도 실패했으면 isComplete가 false다. */
  const askBoth = async (
    fromYes24: () => Promise<Found>,
    fromLibrary: ((source: NationalLibrarySource) => Promise<Book[]>) | null,
  ): Promise<BookList> => {
    let yes24Error: unknown = null;
    try {
      const { items, hasMore, failure } = await fromYes24();
      if (failure) logError('예스24 일부 조회 실패', failure);
      if (items.length > 0) return { items, hasMore, isComplete: !failure };
    } catch (error) {
      yes24Error = error;
      if (yes24) logError('예스24 조회 실패', error);
    }
    if (!nationalLibrary || !fromLibrary) {
      if (yes24Error) throw yes24Error;
      return { items: [], hasMore: false, isComplete: true };
    }
    try {
      const items = await fromLibrary(nationalLibrary);
      if (items.length === 0 && yes24 && yes24Error) throw yes24Error;
      return { items, hasMore: false, isComplete: !yes24 || !yes24Error };
    } catch (error) {
      if (!yes24) throw error;
      if (yes24Error) throw yes24Error;
      logError('국립중앙도서관 조회 실패', error);
      return { items: [], hasMore: false, isComplete: false };
    }
  };

  const cached = async (keyParts: readonly unknown[], dailyBucket: string, cost: number, load: () => Promise<BookList>): Promise<BookList> => {
    const key = await sha256(JSON.stringify([cacheNamespace, ...keyParts]));
    const saved = await readCache(key);
    if (saved) return saved;
    const isAllowed = await takeQuota(dailyBucket, DAY, UPSTREAM_PER_USER_DAY, cost);
    if (!isAllowed) throw new BookApiError('rate_limited', '사용자 일일 한도 초과');
    const list = await load();
    if (list.isComplete) await writeCache(key, list);
    return list;
  };

  const findByIsbn = (isbn13: string, dailyBucket: string) => cached(['isbn', isbn13], dailyBucket, ISBN_LOOKUP_COST, () => askBoth(
    async () => ({ ...await askYes24(ISBN_LOOKUP_COST, (source) => source.findByIsbn(isbn13)), hasMore: false }),
    async (library) => [await library.findByIsbn(isbn13)].filter((book) => book !== null),
  ));

  const findEdition = async (ref: EditionRef, dailyBucket: string): Promise<Book | null> => {
    const load = ref.source === 'yes24'
      ? () => askBoth(async () => {
        const book = await askYes24(1, (source) => source.findById(ref.sourceItemId));
        return { items: book ? [book] : [], hasMore: false };
      }, null)
      : async () => {
        if (!nationalLibrary) throw new BookApiError('not_configured', '국립중앙도서관 키 없음');
        const book = await nationalLibrary.findByIsbn(ref.sourceItemId);
        return { items: book ? [book] : [], hasMore: false, isComplete: true };
      };
    return (await cached(['edition', ref.source, ref.sourceItemId], dailyBucket, 1, load)).items[0] ?? null;
  };

  const findDetail = async (ref: DetailRef, dailyBucket: string): Promise<Book | null> =>
    'isbn13' in ref ? (await findByIsbn(ref.isbn13, dailyBucket)).items[0] ?? null : findEdition(ref, dailyBucket);

  return {
    async search({ query: rawQuery, category, page }: SearchRequest, userId: string): Promise<BookList> {
      await assertUserCanRequest(userId);
      const query = normalizeQuery(rawQuery);
      const canAskLibrary = page === 1 && category !== 'FOREIGN';
      return cached(['search', category, page, query.toLowerCase()], searchBucket(userId), 1, () => askBoth(
        () => askYes24(1, (source) => source.search({ query, category, page })),
        canAskLibrary ? (library) => library.searchTitle(query, category === 'EBOOK') : null,
      ));
    },

    async lookup(request: LookupRequest, userId: string): Promise<BookList> {
      await assertUserCanRequest(userId);
      if ('isbn13' in request) return findByIsbn(request.isbn13, searchBucket(userId));
      const book = await findEdition(request, searchBucket(userId));
      return { items: book ? [book] : [], hasMore: false, isComplete: true };
    },

    /** 서재에 담은 책들의 정보를 모은다. 몇 권이 실패해도 나머지는 보여줄 수 있게 돌려준다. */
    async details({ refs }: DetailsRequest, userId: string): Promise<BookDetails> {
      await assertUserCanRequest(userId);
      const books: (Book | null)[] = [];
      let isComplete = true;
      for (let start = 0; start < refs.length; start += DETAIL_CONCURRENCY) {
        const results = await Promise.allSettled(refs.slice(start, start + DETAIL_CONCURRENCY).map((ref) => findDetail(ref, detailsBucket(userId))));
        results.forEach((result) => {
          books.push(result.status === 'fulfilled' ? result.value : null);
          if (result.status === 'rejected') {
            isComplete = false;
            logError('서재 책 정보 조회 실패', result.reason);
          }
        });
      }
      return { books, isComplete };
    },

    /** 서점 약관을 지키기 위해 책 정보는 버리고 식별자만 남긴다. */
    async register(ref: RegisterRequest, userId: string): Promise<RegisteredEdition> {
      await assertUserCanRequest(userId);
      const existingId = await editions.find(ref);
      if (existingId) return { editionId: existingId };
      const book = await findEdition(ref, searchBucket(userId));
      if (!book) throw new BookApiError('not_found', '없는 상품');
      const { source, sourceItemId } = ref;
      return { editionId: await editions.save({ source, sourceItemId, isbn13: book.isbn13 } as EditionRef & { isbn13: string | null }) };
    },
  };
}

export type BookService = ReturnType<typeof createBookService>;
