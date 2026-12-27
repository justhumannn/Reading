import { z } from 'zod';

import { fromStoreCategory } from './bookClass.ts';
import { type Book, type BookCategory, MAX_PAGE } from './contract.ts';
import { BookApiError } from './errors.ts';
import { toIsbn13 } from './isbn.ts';
import { buildUrl, requestJson, type SourceConfig } from './upstream.ts';

const PAGE_SIZE = 20;
const MAX_EDITIONS = 100;

const itemSchema = z.object({
  itemId: z.number().int().positive(),
  title: z.string().trim().min(1),
  author: z.string().nullish(),
  publisher: z.string().nullish(),
  goodsType: z.string().nullish(),
  adultYn: z.string().nullish(),
  isbn13: z.string().nullish(),
  publishDate: z.string().nullish(),
  pages: z.number().nullish(),
  goodsSortNm: z.string().nullish(),
  // 가로, 세로, 두께 순서의 mm 값. 이름과 달리 height가 두께다.
  length: z.number().nullish(),
  height: z.number().nullish(),
  cover: z.string().nullish(),
  sideCover: z.string().nullish(),
  link: z.string().nullish(),
});
const successSchema = z.object({
  success: z.literal(true),
  data: z.object({ items: z.array(z.unknown()), totalCount: z.number().nullish() }),
});
const failureSchema = z.object({ success: z.literal(false), errorCode: z.string().nullish() });

function toYes24Url(value: string | null | undefined): string | null {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  const isYes24 = url.hostname === 'yes24.com' || url.hostname.endsWith('.yes24.com');
  // 원문이 아니라 해석한 주소를 돌려줘야, 앱의 주소 해석기가 다른 곳으로 읽는 일이 없다.
  return url.protocol === 'https:' && isYes24 && !url.username && !url.password ? url.href : null;
}

/** 명세의 예시는 2013-12-24지만 실제 응답은 20131224로 온다. */
function toIsoDate(value: string): string | null {
  const date = /^(\d{4})-?(0[1-9]|1[0-2])-?(0[1-9]|[12]\d|3[01])$/.exec(value);
  return date ? `${date[1]}-${date[2]}-${date[3]}` : null;
}

const toPositive = (value: number | null | undefined) => (value && value > 0 ? value : null);

function toBook(raw: unknown): Book | null {
  const parsed = itemSchema.safeParse(raw);
  if (!parsed.success) return null;
  const item = parsed.data;
  const isAdult = item.adultYn === 'Y';
  return {
    source: 'yes24',
    sourceItemId: String(item.itemId),
    isbn13: toIsbn13(item.isbn13 ?? ''),
    title: item.title,
    author: item.author ?? '',
    publisher: item.publisher ?? '',
    publishedOn: toIsoDate(item.publishDate ?? ''),
    pages: toPositive(item.pages),
    format: item.goodsType ?? '',
    bookClass: fromStoreCategory(item.goodsSortNm),
    lengthMm: toPositive(item.length),
    thicknessMm: toPositive(item.height),
    coverUrl: isAdult ? null : toYes24Url(item.cover),
    spineUrl: isAdult ? null : toYes24Url(item.sideCover),
    productUrl: toYes24Url(item.link),
  };
}

function toError(status: number, errorCode: string): BookApiError {
  const message = `예스24 응답 ${status} ${errorCode}`;
  if (status === 401) return new BookApiError('not_configured', message);
  if (status === 429) return new BookApiError('busy', message);
  return new BookApiError('unavailable', message);
}

const uniqueById = (books: Book[]) => [...new Map(books.map((book) => [book.sourceItemId, book])).values()];

export function createYes24Source({ apiKey, baseUrl, fetch: fetcher }: SourceConfig) {
  const request = async (path: string, params: Record<string, string>) => {
    const url = buildUrl(baseUrl, path, { ...params, detail: 'Y' });
    const { status, body } = await requestJson('예스24', fetcher, url, { 'X-Api-Key': apiKey });
    const success = successSchema.safeParse(body);
    if (success.success) {
      const { items, totalCount } = success.data.data;
      return { items: items.map(toBook).filter((book) => book !== null), totalCount: totalCount ?? 0 };
    }
    const failure = failureSchema.safeParse(body);
    // 예스24는 결과가 없을 때도 404와 오류 코드를 보낸다. 오류 코드가 없는 404는 주소가 잘못된 것이다.
    if (status === 404 && failure.success) return { items: [], totalCount: 0 };
    throw toError(status, failure.data?.errorCode ?? '알 수 없는 형식');
  };

  return {
    async search({ query, category, page }: { query: string; category: BookCategory; page: number }): Promise<{ items: Book[]; hasMore: boolean }> {
      const { items, totalCount } = await request('goods/itemList', { query, category, page: String(page), pageSize: String(PAGE_SIZE) });
      return { items, hasMore: page < MAX_PAGE && page * PAGE_SIZE < totalCount };
    },

    /** 리커버는 ISBN이 같고 상품 번호만 다를 수 있어, 상세 조회와 검색 결과를 합친다. 서점 호출 2회. failure가 있으면 빠진 판본이 있을 수 있다. */
    async findByIsbn(isbn13: string): Promise<{ items: Book[]; failure: unknown }> {
      const results = await Promise.allSettled([
        request('goods/itemDetail', { searchType: 'ISBN13', query: isbn13 }),
        request('goods/itemList', { query: isbn13, category: 'ALL', page: '1', pageSize: String(MAX_EDITIONS) }),
      ]);
      const succeeded = results.filter((result) => result.status === 'fulfilled');
      const failed = results.find((result) => result.status === 'rejected');
      const items = uniqueById(succeeded.flatMap((result) => result.value.items).filter((book) => book.isbn13 === isbn13));
      if (items.length === 0 && failed) throw failed.reason;
      return { items, failure: failed?.reason ?? null };
    },

    async findById(itemId: string): Promise<Book | null> {
      const { items } = await request('goods/itemDetail', { searchType: 'ItemId', query: itemId });
      return items.find((book) => book.sourceItemId === itemId) ?? null;
    },
  };
}

export type Yes24Source = ReturnType<typeof createYes24Source>;
