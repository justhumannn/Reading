import { createHandler } from './handler.ts';

const ID = '7f9cc95f-a734-490d-9a3b-ea0d02dc0127';
const OTHER_ID = '1b0c55d1-5c1f-4c39-8a55-0a5b7f2f3a11';
const deps = { findShared: jest.fn(), findOwners: jest.fn(), loadPhoto: jest.fn(), logError: jest.fn() };
const handler = createHandler(deps);
const post = (body: unknown, headers: Record<string, string> = { Authorization: 'Bearer good' }) =>
  handler(new Request('http://local/covers', { method: 'POST', headers, body: JSON.stringify(body) }));

beforeEach(() => {
  jest.resetAllMocks();
  deps.findShared.mockImplementation(async (_, ids: string[]) => ids);
  deps.findOwners.mockImplementation(async (ids: string[]) => new Map(ids.map((id) => [id, 'user-1'])));
  deps.loadPhoto.mockResolvedValue(new Uint8Array([1, 2, 3]));
});

test('공개한 표지의 내용만 내주고, 기기나 중간 서버에 남기지 않는다', async () => {
  const response = await post({ entryId: ID });
  expect(await response.json()).toEqual({ success: true, data: { jpegBase64: 'AQID' }, error: null });
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(response.headers.get('Last-Modified')).toBeNull();
  expect(deps.findShared).toHaveBeenCalledWith('Bearer good', [ID], 'cover');
  expect(deps.loadPhoto).toHaveBeenCalledWith(`user-1/${ID}/cover.jpg`);
});

test('장소 사진을 내준다', async () => {
  expect(await (await post({ entryId: ID, kind: 'place' })).json()).toMatchObject({ data: { jpegBase64: 'AQID' } });
  expect(deps.findShared).toHaveBeenCalledWith('Bearer good', [ID], 'place');
  expect(deps.loadPhoto).toHaveBeenCalledWith(`user-1/${ID}/place.jpg`);
});

test('핀에 넣을 작은 사진은 여러 장을 한 번에 내주고, 볼 수 없는 것은 뺀다', async () => {
  deps.findShared.mockResolvedValue([ID]);
  const response = await post({ pinEntryIds: [ID, OTHER_ID] });
  expect(await response.json()).toEqual({ success: true, data: { photos: [{ entryId: ID, jpegBase64: 'AQID' }] }, error: null });
  expect(deps.findShared).toHaveBeenCalledWith('Bearer good', [ID, OTHER_ID], 'place');
  expect(deps.loadPhoto.mock.calls).toEqual([[`user-1/${ID}/place-thumb.jpg`]]);
});

test('여러 장 가운데 하나를 읽지 못해도 나머지는 내준다', async () => {
  deps.loadPhoto.mockRejectedValueOnce(new Error('offline'));
  expect((await (await post({ pinEntryIds: [ID, OTHER_ID] })).json()).data.photos).toEqual([{ entryId: OTHER_ID, jpegBase64: 'AQID' }]);
  expect(deps.logError).toHaveBeenCalledTimes(1);
});

test('보여도 되는 책이 아니면 파일을 읽지 않는다', async () => {
  deps.findShared.mockResolvedValue([]);
  expect((await post({ entryId: ID })).status).toBe(404);
  expect(await (await post({ pinEntryIds: [ID] })).json()).toMatchObject({ data: { photos: [] } });
  expect(deps.findOwners).not.toHaveBeenCalled();
  expect(deps.loadPhoto).not.toHaveBeenCalled();
});

test('그사이 지운 책이면 공개하지 않은 책과 똑같이 답한다', async () => {
  deps.findOwners.mockResolvedValue(new Map());
  expect((await post({ entryId: ID })).status).toBe(404);
});

test('로그인하지 않으면 거절한다', async () => {
  expect((await post({ entryId: ID }, {})).status).toBe(401);
  deps.findShared.mockResolvedValue(null);
  expect((await post({ entryId: ID })).status).toBe(401);
  expect((await post({ pinEntryIds: [ID] })).status).toBe(401);
  expect(deps.loadPhoto).not.toHaveBeenCalled();
});

test.each([
  [{}], [{ entryId: '../secret' }], [{ entryId: 1 }], [{ entryId: ID, kind: 'spine' }], [{ pinEntryIds: [] }], [{ pinEntryIds: ['../secret'] }],
  [{ pinEntryIds: Array(21).fill(ID) }],
])('잘못된 요청 %j은 거절한다', async (body) => {
  expect((await post(body)).status).toBe(400);
  expect(deps.findShared).not.toHaveBeenCalled();
});

test('POST가 아니면 거절하고, 브라우저의 사전 확인에는 답한다', async () => {
  expect((await handler(new Request('http://local/covers'))).status).toBe(405);
  expect((await handler(new Request('http://local/covers', { method: 'OPTIONS' }))).status).toBe(204);
});

test('실패하면 기록을 남기고 내부 내용은 감춘다', async () => {
  deps.loadPhoto.mockRejectedValue(new Error('path/user-1'));
  const response = await post({ entryId: ID });
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain('user-1');
  expect(deps.logError).toHaveBeenCalled();
});
