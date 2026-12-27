import { type BookServiceDeps, createBookService } from './bookService.ts';
import { BookApiError } from './errors.ts';
import { ISBN, book } from './testFixtures.ts';

const nlBook = book({ source: 'nl', sourceItemId: ISBN, title: '도서관 책' });
const searchInput = { action: 'search', query: '클린  코드 ', category: 'BOOK', page: 1 } as const;

function setUp(overrides: Partial<BookServiceDeps> = {}) {
  const saved = new Map<string, unknown>();
  const deps = {
    yes24: {
      search: jest.fn(async () => ({ items: [book()], hasMore: true })),
      findByIsbn: jest.fn(async (): Promise<{ items: ReturnType<typeof book>[]; failure: unknown }> => ({ items: [book()], failure: null })),
      findById: jest.fn(async (): Promise<ReturnType<typeof book> | null> => book()),
    },
    nationalLibrary: { searchTitle: jest.fn(async () => [nlBook]), findByIsbn: jest.fn(async (): Promise<typeof nlBook | null> => nlBook) },
    cache: {
      get: jest.fn(async (key: string) => saved.get(key) ?? null),
      set: jest.fn(async (key: string, value: unknown, _ttl: number) => { saved.set(key, value); }),
    },
    takeQuota: jest.fn(async (_bucket: string, _window: number, _limit: number, _cost: number) => true),
    editions: { find: jest.fn(async (): Promise<string | null> => null), save: jest.fn(async () => 'edition-1') },
    cacheNamespace: 'live',
    logError: jest.fn(),
    wait: jest.fn(async (_ms: number) => undefined),
  };
  return { deps, service: createBookService({ ...deps, ...overrides } as unknown as BookServiceDeps) };
}

test('같은 검색은 캐시로 답해 서점을 다시 부르지 않는다', async () => {
  const { deps, service } = setUp();
  const first = await service.search(searchInput, 'user-1');
  const second = await service.search({ ...searchInput, query: '클린 코드' }, 'user-2');
  expect(first).toEqual({ items: [book()], hasMore: true, isComplete: true });
  expect(second).toEqual(first);
  expect(deps.yes24.search).toHaveBeenCalledTimes(1);
  expect(deps.yes24.search).toHaveBeenCalledWith({ query: '클린 코드', category: 'BOOK', page: 1 });
});

test('모의 서점의 결과를 실제 검색에 쓰지 않는다', async () => {
  const { deps, service } = setUp();
  await createBookService({ ...deps, cacheNamespace: 'mock' } as unknown as BookServiceDeps).search(searchInput, 'user-1');
  await service.search(searchInput, 'user-1');
  expect(deps.yes24.search).toHaveBeenCalledTimes(2);
});

test('캐시 키에 검색어가 드러나지 않고, 모든 캐시는 하루 안에 만료된다', async () => {
  const { deps, service } = setUp();
  await service.search(searchInput, 'user-1');
  const [key, , ttl] = deps.cache.set.mock.calls[0]!;
  expect(key).toMatch(/^[0-9a-f]{64}$/);
  expect(ttl).toBeLessThanOrEqual(86400);
});

test('예스24에 없으면 국립중앙도서관에서 찾는다', async () => {
  const { deps, service } = setUp();
  deps.yes24.search.mockResolvedValue({ items: [], hasMore: false });
  expect(await service.search(searchInput, 'user-1')).toEqual({ items: [nlBook], hasMore: false, isComplete: true });
  deps.yes24.findByIsbn.mockResolvedValue({ items: [], failure: null });
  expect(await service.lookup({ action: 'lookup', isbn13: ISBN }, 'user-1')).toEqual({ items: [nlBook], hasMore: false, isComplete: true });
});

test('일부 조회가 실패한 판본 목록은 보여주되 캐시하지 않는다', async () => {
  const { deps, service } = setUp();
  deps.yes24.findByIsbn.mockResolvedValue({ items: [book()], failure: new BookApiError('busy', '429') });
  expect(await service.lookup({ action: 'lookup', isbn13: ISBN }, 'user-1')).toEqual({ items: [book()], hasMore: false, isComplete: false });
  expect(deps.cache.set).not.toHaveBeenCalled();
  expect(deps.logError).toHaveBeenCalled();
});

test('예스24가 멈춰도 도서관 결과로 답하되, 그 결과는 캐시하지 않는다', async () => {
  const { deps, service } = setUp();
  deps.yes24.search.mockRejectedValue(new BookApiError('unavailable', 'down'));
  expect((await service.search(searchInput, 'user-1')).items).toEqual([nlBook]);
  expect(deps.cache.set).not.toHaveBeenCalled();
  expect(deps.logError).toHaveBeenCalled();
});

test('예스24가 멈췄고 도서관에도 없으면 결과 없음이 아니라 오류로 알린다', async () => {
  const { deps, service } = setUp();
  deps.yes24.search.mockRejectedValue(new BookApiError('unavailable', 'down'));
  deps.nationalLibrary.searchTitle.mockResolvedValue([]);
  await expect(service.search(searchInput, 'user-1')).rejects.toMatchObject({ code: 'unavailable' });
});

test('도서관 조회만 실패하면 빈 결과로 답하되 캐시하지 않는다', async () => {
  const { deps, service } = setUp();
  deps.yes24.search.mockResolvedValue({ items: [], hasMore: false });
  deps.nationalLibrary.searchTitle.mockRejectedValue(new Error('down'));
  expect((await service.search(searchInput, 'user-1')).items).toEqual([]);
  expect(deps.cache.set).not.toHaveBeenCalled();
});

test('둘째 쪽과 외국도서는 도서관에서 찾지 않는다', async () => {
  const { deps, service } = setUp();
  deps.yes24.search.mockResolvedValue({ items: [], hasMore: false });
  await service.search({ ...searchInput, page: 2 }, 'user-1');
  await service.search({ ...searchInput, category: 'FOREIGN' }, 'user-1');
  expect(deps.nationalLibrary.searchTitle).not.toHaveBeenCalled();
});

test('키가 하나도 없으면 준비되지 않았다고 알린다', async () => {
  const { service } = setUp({ yes24: null, nationalLibrary: null });
  await expect(service.search(searchInput, 'user-1')).rejects.toMatchObject({ code: 'not_configured' });
  await expect(service.lookup({ action: 'lookup', isbn13: ISBN }, 'user-1')).rejects.toMatchObject({ code: 'not_configured' });
});

test('도서관 키만 있어도 검색할 수 있다', async () => {
  const { service } = setUp({ yes24: null });
  expect((await service.search(searchInput, 'user-1')).items).toEqual([nlBook]);
});

test('사용자 한도를 넘으면 rate_limited, 서점 전체 한도를 넘으면 busy로 구분한다', async () => {
  const { deps, service } = setUp({ nationalLibrary: null });
  deps.takeQuota.mockImplementation(async (bucket) => !bucket.startsWith('user:'));
  await expect(service.search(searchInput, 'user-1')).rejects.toMatchObject({ code: 'rate_limited' });
  deps.takeQuota.mockImplementation(async (bucket) => !bucket.startsWith('yes24:'));
  await expect(service.search(searchInput, 'user-1')).rejects.toMatchObject({ code: 'busy' });
  expect(deps.yes24.search).not.toHaveBeenCalled();
});

test('초당 한도에 걸리면 잠깐 기다렸다가 다시 시도한다', async () => {
  const { deps, service } = setUp();
  let refusals = 1;
  deps.takeQuota.mockImplementation(async (bucket) => bucket !== 'yes24:second' || refusals-- <= 0);
  expect((await service.search(searchInput, 'user-1')).items).toEqual([book()]);
  expect(deps.wait).toHaveBeenCalledTimes(1);
});

test('캐시가 고장 나도 검색은 된다', async () => {
  const { deps, service } = setUp();
  deps.cache.get.mockRejectedValue(new Error('db'));
  deps.cache.set.mockRejectedValue(new Error('db'));
  expect((await service.search(searchInput, 'user-1')).items).toEqual([book()]);
});

test('상품 번호로도 판본을 볼 수 있다', async () => {
  const { deps, service } = setUp();
  expect((await service.lookup({ action: 'lookup', source: 'yes24', sourceItemId: '11681152' }, 'user-1')).items).toEqual([book()]);
  deps.yes24.findById.mockResolvedValue(null);
  expect((await service.lookup({ action: 'lookup', source: 'yes24', sourceItemId: '2' }, 'user-1')).items).toEqual([]);
});

describe('판본 등록', () => {
  const input = { action: 'register', source: 'yes24', sourceItemId: '11681152' } as const;

  test('서점에 실제로 있는 상품만, 식별자만 저장한다', async () => {
    const { deps, service } = setUp();
    expect(await service.register(input, 'user-1')).toEqual({ editionId: 'edition-1' });
    expect(deps.editions.save).toHaveBeenCalledWith({ source: 'yes24', sourceItemId: '11681152', isbn13: ISBN });

    deps.yes24.findById.mockResolvedValue(null);
    await expect(service.register({ ...input, sourceItemId: '404' }, 'user-1')).rejects.toMatchObject({ code: 'not_found' });
    expect(deps.editions.save).toHaveBeenCalledTimes(1);
  });

  test('이미 등록된 판본이면 서점을 부르지 않는다', async () => {
    const { deps, service } = setUp();
    deps.editions.find.mockResolvedValue('edition-0');
    expect(await service.register(input, 'user-1')).toEqual({ editionId: 'edition-0' });
    expect(deps.yes24.findById).not.toHaveBeenCalled();
  });

  test('도서관 책은 ISBN으로 확인한다', async () => {
    const { deps, service } = setUp();
    await service.register({ action: 'register', source: 'nl', sourceItemId: ISBN }, 'user-1');
    expect(deps.nationalLibrary.findByIsbn).toHaveBeenCalledWith(ISBN);
  });
});

describe('서재에 담은 책 정보 묶음 조회', () => {
  const refs = [{ source: 'yes24' as const, sourceItemId: '11681152' }, { source: 'nl' as const, sourceItemId: ISBN }, { isbn13: ISBN }];

  test('요청한 순서대로 돌려주고, 두 번째부터는 캐시를 쓴다', async () => {
    const { deps, service } = setUp();
    const expected = { books: [book(), nlBook, book()], isComplete: true };
    expect(await service.details({ action: 'details', refs }, 'user-1')).toEqual(expected);
    expect(await service.details({ action: 'details', refs }, 'user-2')).toEqual(expected);
    expect(deps.yes24.findById).toHaveBeenCalledTimes(1);
    expect(deps.takeQuota.mock.calls.filter(([bucket]) => bucket === 'user:user-1:minute')).toHaveLength(1);
  });

  test('한 권이 실패해도 나머지는 돌려주고, 다시 물어볼 수 있게 알린다', async () => {
    const { deps, service } = setUp();
    deps.yes24.findById.mockRejectedValue(new BookApiError('busy', '429'));
    expect(await service.details({ action: 'details', refs }, 'user-1')).toEqual({ books: [null, nlBook, book()], isComplete: false });
    expect(deps.logError).toHaveBeenCalled();
  });

  test('서재를 많이 봐도 검색 한도를 쓰지 않는다', async () => {
    const { deps, service } = setUp();
    await service.details({ action: 'details', refs }, 'user-1');
    const buckets = deps.takeQuota.mock.calls.map(([bucket]) => bucket);
    expect(buckets).toContain('user:user-1:details-day');
    expect(buckets).not.toContain('user:user-1:day');
  });

  test('서점에서 사라진 책은 실패로 치지 않는다', async () => {
    const { deps, service } = setUp();
    deps.yes24.findById.mockResolvedValue(null);
    expect(await service.details({ action: 'details', refs: [refs[0]!] }, 'user-1')).toEqual({ books: [null], isComplete: true });
  });

  test('한꺼번에 세 권까지만 서점에 묻는다', async () => {
    const { deps, service } = setUp();
    let running = 0;
    let peak = 0;
    deps.yes24.findById.mockImplementation(async () => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 1));
      running -= 1;
      return book();
    });
    const many = Array.from({ length: 10 }, (_, index) => ({ source: 'yes24' as const, sourceItemId: String(index + 1) }));
    expect((await service.details({ action: 'details', refs: many }, 'user-1')).books).toHaveLength(10);
    expect(peak).toBe(3);
  });
});
