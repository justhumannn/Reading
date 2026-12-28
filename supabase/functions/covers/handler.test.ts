import { createHandler } from './handler.ts';

const ENTRY_ID = '7f9cc95f-a734-490d-9a3b-ea0d02dc0127';
const deps = { isCoverShared: jest.fn(), loadCover: jest.fn(), logError: jest.fn() };
const handler = createHandler(deps);
const post = (body: unknown, headers: Record<string, string> = { Authorization: 'Bearer good' }) =>
  handler(new Request('http://local/covers', { method: 'POST', headers, body: JSON.stringify(body) }));

beforeEach(() => {
  jest.resetAllMocks();
  deps.isCoverShared.mockResolvedValue(true);
  deps.loadCover.mockResolvedValue(new Uint8Array([1, 2, 3]));
});

test('공개한 표지의 내용만 내주고, 기기나 중간 서버에 남기지 않는다', async () => {
  const response = await post({ entryId: ENTRY_ID });
  expect(await response.json()).toEqual({ success: true, data: { jpegBase64: 'AQID' }, error: null });
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(response.headers.get('Last-Modified')).toBeNull();
  expect(deps.isCoverShared).toHaveBeenCalledWith('Bearer good', ENTRY_ID);
});

test('보여도 되는 책이 아니면 파일을 읽지 않는다', async () => {
  deps.isCoverShared.mockResolvedValue(false);
  expect((await post({ entryId: ENTRY_ID })).status).toBe(404);
  expect(deps.loadCover).not.toHaveBeenCalled();
});

test('파일이 없으면 공개하지 않은 책과 똑같이 답한다', async () => {
  deps.loadCover.mockResolvedValue(null);
  expect((await post({ entryId: ENTRY_ID })).status).toBe(404);
});

test('로그인하지 않으면 거절한다', async () => {
  expect((await post({ entryId: ENTRY_ID }, {})).status).toBe(401);
  deps.isCoverShared.mockResolvedValue(null);
  expect((await post({ entryId: ENTRY_ID })).status).toBe(401);
  expect(deps.loadCover).not.toHaveBeenCalled();
});

test.each([[{}], [{ entryId: '../secret' }], [{ entryId: 1 }]])('잘못된 요청 %j은 거절한다', async (body) => {
  expect((await post(body)).status).toBe(400);
  expect(deps.isCoverShared).not.toHaveBeenCalled();
});

test('POST가 아니면 거절하고, 브라우저의 사전 확인에는 답한다', async () => {
  expect((await handler(new Request('http://local/covers'))).status).toBe(405);
  expect((await handler(new Request('http://local/covers', { method: 'OPTIONS' }))).status).toBe(204);
});

test('실패하면 기록을 남기고 내부 내용은 감춘다', async () => {
  deps.loadCover.mockRejectedValue(new Error('path/user-1'));
  const response = await post({ entryId: ENTRY_ID });
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain('user-1');
  expect(deps.logError).toHaveBeenCalled();
});
