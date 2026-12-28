import { AccountGoneError, createHandler } from './handler.ts';

const steps: string[] = [];
const deps = { findUser: jest.fn(), listPhotos: jest.fn(), removePhotos: jest.fn(), deleteUser: jest.fn(), logError: jest.fn() };
const handler = createHandler(deps);
const post = (headers: Record<string, string> = { Authorization: 'Bearer good' }) => handler(new Request('http://local/delete-account', { method: 'POST', headers }));

beforeEach(() => {
  jest.resetAllMocks();
  steps.length = 0;
  deps.findUser.mockResolvedValue('user-1');
  deps.listPhotos.mockResolvedValue([]);
  deps.removePhotos.mockImplementation(async (paths: string[]) => { steps.push(`remove ${paths.join()}`); });
  deps.deleteUser.mockImplementation(async () => { steps.push('delete user'); });
});

test('사진을 모두 지운 다음 계정을 지우고, 그사이에 올라온 사진도 지운다', async () => {
  deps.listPhotos.mockResolvedValueOnce(['a', 'b']).mockResolvedValueOnce(['c']).mockResolvedValueOnce([]).mockResolvedValueOnce(['late']).mockResolvedValueOnce([]);
  const response = await post();
  expect(await response.json()).toEqual({ success: true, data: null, error: null });
  expect(steps).toEqual(['remove a,b', 'remove c', 'delete user', 'remove late']);
  expect(deps.findUser).toHaveBeenCalledWith('good');
  expect(deps.deleteUser).toHaveBeenCalledWith('user-1');
});

test('사진을 지우지 못하면 계정을 남겨 다시 시도할 수 있게 한다', async () => {
  deps.listPhotos.mockResolvedValue(['a']);
  deps.removePhotos.mockRejectedValue(new Error('storage user-1'));
  const response = await post();
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain('user-1');
  expect(deps.deleteUser).not.toHaveBeenCalled();
  expect(deps.logError).toHaveBeenCalled();
});

test('지워지지 않는 사진 때문에 끝없이 돌지 않는다', async () => {
  deps.listPhotos.mockResolvedValue(['stuck']);
  expect((await post()).status).toBe(500);
  expect(deps.deleteUser).not.toHaveBeenCalled();
});

test('계정을 지운 뒤에 남은 사진을 못 지워도 지워졌다고 답하고 기록을 남긴다', async () => {
  deps.listPhotos.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('storage'));
  expect((await post()).status).toBe(200);
  expect(deps.logError).toHaveBeenCalledWith(expect.stringContaining('user-1'), expect.any(Error));
});

test('로그인하지 않으면 거절한다', async () => {
  expect((await post({})).status).toBe(401);
  expect((await post({ Authorization: 'Basic x' })).status).toBe(401);
  deps.findUser.mockResolvedValue(null);
  expect((await post()).status).toBe(401);
  expect(deps.listPhotos).not.toHaveBeenCalled();
  expect(deps.deleteUser).not.toHaveBeenCalled();
});

test('이미 지운 계정과 인증 서버의 오류를 구별해 답한다', async () => {
  deps.findUser.mockRejectedValueOnce(new AccountGoneError());
  expect((await post()).status).toBe(410);
  deps.findUser.mockRejectedValueOnce(new Error('rate limit'));
  expect((await post()).status).toBe(500);
  expect(deps.deleteUser).not.toHaveBeenCalled();
});

test('POST가 아니면 거절하고, 브라우저의 사전 확인에는 답한다', async () => {
  expect((await handler(new Request('http://local/delete-account', { headers: { Authorization: 'Bearer good' } }))).status).toBe(405);
  expect((await handler(new Request('http://local/delete-account', { method: 'OPTIONS' }))).status).toBe(204);
  expect(deps.deleteUser).not.toHaveBeenCalled();
});
