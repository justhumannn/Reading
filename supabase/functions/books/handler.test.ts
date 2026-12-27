import { BookApiError } from './errors.ts';
import { createHandler } from './handler.ts';
import { ISBN, book } from './testFixtures.ts';

const service = { search: jest.fn(), lookup: jest.fn(), register: jest.fn(), details: jest.fn() };
const logError = jest.fn();
const handler = createHandler({
  authenticate: async (token) => (token === 'good' ? 'user-1' : null),
  service, logError,
});
const post = (body: unknown, token: string | null = 'good') => handler(new Request('http://local/books', {
  method: 'POST',
  headers: token ? { Authorization: `Bearer ${token}` } : {},
  body: typeof body === 'string' ? body : JSON.stringify(body),
}));

beforeEach(() => jest.resetAllMocks());

test('로그인한 사용자의 검색을 처리한다', async () => {
  service.search.mockResolvedValue({ items: [book()], hasMore: false });
  const response = await post({ action: 'search', query: ' 클린 코드 ' });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ success: true, data: { items: [book()], hasMore: false }, error: null });
  expect(service.search).toHaveBeenCalledWith({ action: 'search', query: '클린 코드', category: 'BOOK', page: 1 }, 'user-1');
});

test.each([null, 'bad'])('로그인하지 않으면(%s) 거절한다', async (token) => {
  const response = await post({ action: 'search', query: '책' }, token);
  expect(response.status).toBe(401);
  expect(service.search).not.toHaveBeenCalled();
});

test.each([
  ['JSON이 아님', '{'],
  ['너무 큰 본문', { action: 'search', query: '책', extra: 'x'.repeat(5000) }],
  ['빈 묶음', { action: 'details', refs: [] }],
  ['너무 큰 묶음', { action: 'details', refs: Array(21).fill({ isbn13: ISBN }) }],
  ['모르는 동작', { action: 'drop' }],
  ['빈 검색어', { action: 'search', query: '  ' }],
  ['너무 긴 검색어', { action: 'search', query: '가'.repeat(101) }],
  ['너무 큰 쪽 번호', { action: 'search', query: '책', page: 1000 }],
  ['틀린 ISBN', { action: 'lookup', isbn13: '9788966260958' }],
  ['숫자가 아닌 상품 번호', { action: 'register', source: 'yes24', sourceItemId: '1&detail=Y' }],
  ['ISBN이 아닌 도서관 번호', { action: 'register', source: 'nl', sourceItemId: '123' }],
  ['사용자 판본', { action: 'register', source: 'user', sourceItemId: '1' }],
])('%s 요청은 400으로 거절한다', async (_, body) => {
  expect((await post(body)).status).toBe(400);
});

test('다른 동작도 각각의 서비스로 넘긴다', async () => {
  service.lookup.mockResolvedValue({ items: [], hasMore: false });
  service.register.mockResolvedValue({ editionId: 'e' });
  expect((await post({ action: 'lookup', isbn13: ISBN })).status).toBe(200);
  expect((await post({ action: 'register', source: 'nl', sourceItemId: ISBN })).status).toBe(200);
});

test('오류 종류를 상태 코드로 알리고, 내부 내용은 감춘다', async () => {
  service.search.mockRejectedValueOnce(new BookApiError('rate_limited', '내부 설명'));
  const limited = await post({ action: 'search', query: '책' });
  expect(limited.status).toBe(429);
  expect(await limited.json()).toEqual({ success: false, data: null, error: { code: 'rate_limited' } });

  service.search.mockRejectedValueOnce(new Error('postgres://secret'));
  const broken = await post({ action: 'search', query: '책' });
  expect(broken.status).toBe(500);
  expect(await broken.text()).not.toContain('secret');
  expect(logError).toHaveBeenCalled();
});

test('웹 미리보기를 위한 사전 요청에 답하고, POST가 아니면 거절한다', async () => {
  const preflight = await handler(new Request('http://local/books', { method: 'OPTIONS' }));
  expect(preflight.status).toBe(204);
  expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe('*');
  expect((await handler(new Request('http://local/books'))).status).toBe(405);
});
