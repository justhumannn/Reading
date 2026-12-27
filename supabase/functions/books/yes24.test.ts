import { ISBN, book, yes24Error, yes24Item, yes24Response } from './testFixtures.ts';
import { createYes24Source } from './yes24.ts';

const fetchMock = jest.fn<Promise<Response>, [URL, RequestInit]>();
const yes24 = createYes24Source({ apiKey: 'yk_test', baseUrl: 'https://apis.yes24.com/v1', fetch: fetchMock as unknown as typeof fetch });
const requestedUrl = (call = 0) => fetchMock.mock.calls[call]![0];

beforeEach(() => fetchMock.mockReset());

test('키는 헤더로만 보내고, 필요한 정보만 골라 돌려준다', async () => {
  fetchMock.mockResolvedValue(yes24Response([yes24Item({ shopPrice: 33000 })], 45));
  const result = await yes24.search({ query: '클린 코드&page=9', category: 'BOOK', page: 2 });

  expect(result).toEqual({ items: [book()], hasMore: true });
  const [url, init] = fetchMock.mock.calls[0]!;
  expect(new Headers(init.headers).get('X-Api-Key')).toBe('yk_test');
  expect(url.href).not.toContain('yk_test');
  expect(init.redirect).toBe('error');
  expect(Object.fromEntries(url.searchParams)).toEqual({ query: '클린 코드&page=9', category: 'BOOK', page: '2', pageSize: '20', detail: 'Y' });
});

test.each([['20131224', '2013-12-24'], ['2013-12-24', '2013-12-24'], ['20130000', null], ['', null]])('출간일 %s을 읽는다', async (publishDate, publishedOn) => {
  fetchMock.mockResolvedValue(yes24Response([yes24Item({ publishDate })]));
  expect((await yes24.search({ query: '책', category: 'BOOK', page: 1 })).items[0]?.publishedOn).toBe(publishedOn);
});

test('마지막 쪽이면 더 없다고 알린다', async () => {
  fetchMock.mockResolvedValue(yes24Response([yes24Item()], 40));
  expect((await yes24.search({ query: '책', category: 'BOOK', page: 2 })).hasMore).toBe(false);
  fetchMock.mockResolvedValue(yes24Response([yes24Item()], 5000));
  expect((await yes24.search({ query: '책', category: 'BOOK', page: 50 })).hasMore).toBe(false);
});

test('형식이 어긋난 상품은 빼고, 안전하지 않은 주소와 성인 상품 표지는 비운다', async () => {
  fetchMock.mockResolvedValue(yes24Response([
    yes24Item({ title: null }),
    yes24Item({ link: 'javascript:alert(1)', cover: 'https://evil.example/yes24.com', sideCover: '', isbn13: '', pages: 0, publishDate: '미정' }),
    yes24Item({ link: 'https://user@www.yes24.com/', cover: 'https://image.yes24.com\\@evil.example/x' }),
    yes24Item({ adultYn: 'Y' }),
  ]));
  const { items } = await yes24.search({ query: '책', category: 'BOOK', page: 1 });
  expect(items).toEqual([
    book({ productUrl: null, coverUrl: null, spineUrl: null, isbn13: null, pages: null, publishedOn: null }),
    book({ productUrl: null, coverUrl: 'https://image.yes24.com/@evil.example/x' }),
    book({ coverUrl: null, spineUrl: null }),
  ]);
});

test('ISBN이 같은 판본을 모두 모으고, 교정된 검색어로 나온 다른 책은 뺀다', async () => {
  fetchMock.mockImplementation(async (url) => url.pathname.endsWith('itemDetail')
    ? yes24Response([yes24Item()])
    : yes24Response([yes24Item(), yes24Item({ itemId: 999, title: '클린 코드 (리커버)' }), yes24Item({ itemId: 5, isbn13: '9780439420891' })]));
  const { items } = await yes24.findByIsbn(ISBN);
  expect(items.map((item) => item.sourceItemId)).toEqual(['11681152', '999']);
});

test('두 조회 중 하나만 실패하면 빠진 판본이 있을 수 있다고 알리고, 보여줄 것이 없으면 오류를 낸다', async () => {
  fetchMock.mockImplementation(async (url) => url.pathname.endsWith('itemDetail') ? yes24Error(502, 'UPSTREAM_UNAVAILABLE') : yes24Response([yes24Item()]));
  expect(await yes24.findByIsbn(ISBN)).toMatchObject({ items: [book()], failure: { code: 'unavailable' } });
  fetchMock.mockImplementation(async (url) => url.pathname.endsWith('itemDetail') ? yes24Error(502, 'UPSTREAM_UNAVAILABLE') : yes24Response([]));
  await expect(yes24.findByIsbn(ISBN)).rejects.toMatchObject({ code: 'unavailable' });
  fetchMock.mockImplementation(async () => yes24Error(502, 'UPSTREAM_UNAVAILABLE'));
  await expect(yes24.findByIsbn(ISBN)).rejects.toMatchObject({ code: 'unavailable' });
});

test('상품 번호로 한 판본을 찾는다', async () => {
  fetchMock.mockResolvedValue(yes24Response([yes24Item()]));
  expect(await yes24.findById('11681152')).toEqual(book());
  expect(Object.fromEntries(requestedUrl().searchParams)).toMatchObject({ searchType: 'ItemId', query: '11681152' });

  fetchMock.mockResolvedValue(yes24Response([yes24Item({ itemId: 1 })]));
  expect(await yes24.findById('11681152')).toBeNull();
});

test('결과 없음(404)은 오류가 아니다', async () => {
  fetchMock.mockImplementation(async () => yes24Error(404, 'SEARCH_001'));
  expect(await yes24.search({ query: '없는책', category: 'BOOK', page: 1 })).toEqual({ items: [], hasMore: false });
  expect(await yes24.findById('1')).toBeNull();
});

test.each([
  ['잘못된 키', async () => yes24Error(401, 'AUTH_002'), 'not_configured'],
  ['한도 초과', async () => yes24Error(429, 'RATE'), 'busy'],
  ['서버 오류', async () => new Response('<html>', { status: 503 }), 'unavailable'],
  ['없는 주소(404 페이지)', async () => new Response('<html>', { status: 404 }), 'unavailable'],
  ['알 수 없는 형식', async () => Response.json({ hello: 1 }), 'unavailable'],
  ['시간 초과', async () => { throw new DOMException('timeout', 'TimeoutError'); }, 'unavailable'],
])('%s를 구분해 알린다', async (_, respond, code) => {
  fetchMock.mockImplementation(respond);
  await expect(yes24.search({ query: '책', category: 'BOOK', page: 1 })).rejects.toMatchObject({ code });
});
