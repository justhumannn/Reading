import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import { signOut } from '@/features/auth/authService';
import { supabase } from '@/lib/supabase';

import { ConsentWithdrawnError, deleteAccount, fetchConsents, giveConsent, recordLocationUse, withdrawLocationConsent } from './accountService';

jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn(), from: jest.fn(), functions: { invoke: jest.fn() } } }));
jest.mock('@/features/auth/authService', () => ({ signOut: jest.fn() }));

const rpc = jest.mocked(supabase.rpc);
const invoke = jest.mocked(supabase.functions.invoke);
const eq = jest.fn();
const select = jest.fn();
const respond = (error: unknown = null) => rpc.mockResolvedValue({ data: null, error } as never);

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(supabase.from).mockReturnValue({ select, delete: () => ({ eq }) } as never);
  invoke.mockResolvedValue({ data: { success: true }, error: null } as never);
  jest.mocked(signOut).mockResolvedValue({ ok: true });
});

test('문서마다 동의한 판을 가져온다', async () => {
  select.mockResolvedValue({ data: [{ document: 'terms', version: '2027-01-01' }], error: null });
  expect(await fetchConsents()).toEqual({ terms: '2027-01-01' });
  select.mockResolvedValue({ data: null, error: new Error('offline') });
  await expect(fetchConsents()).rejects.toThrow(/확인하지 못했어요/);
});

test('어느 판에 동의했는지 보낸다', async () => {
  respond();
  await giveConsent('terms', '2027-01-01');
  expect(rpc).toHaveBeenCalledWith('give_consent', { p_document: 'terms', p_version: '2027-01-01' });
  respond({ code: 'X' });
  await expect(giveConsent('terms', '2027-01-01')).rejects.toThrow(/동의를 저장하지 못했어요/);
});

test('위치 동의만 거둔다', async () => {
  eq.mockResolvedValue({ error: null });
  await withdrawLocationConsent();
  expect(eq).toHaveBeenCalledWith('document', 'location');
  eq.mockResolvedValue({ error: { code: 'X' } });
  await expect(withdrawLocationConsent()).rejects.toThrow(/거두지 못했어요/);
});

test('위치를 쓴 사실을 남기고, 남길 수 없으면 까닭을 알려준다', async () => {
  respond();
  await recordLocationUse('map');
  expect(rpc).toHaveBeenCalledWith('record_location_use', { p_purpose: 'map' });
  respond({ code: 'RD002' });
  await expect(recordLocationUse('map')).rejects.toThrow(ConsentWithdrawnError);
  respond({ code: '' });
  await expect(recordLocationUse('map')).rejects.toThrow(/인터넷 연결/);
});

test('계정을 지우면 이 기기에서도 로그아웃한다', async () => {
  await deleteAccount();
  expect(invoke).toHaveBeenCalledWith('delete-account', { method: 'POST' });
  expect(signOut).toHaveBeenCalled();
});

test('지우지 못했으면 로그아웃하지 않아 다시 시도할 수 있다', async () => {
  invoke.mockResolvedValue({ data: null, error: new FunctionsFetchError(new Error('offline')) } as never);
  await expect(deleteAccount()).rejects.toThrow(/지우지 못했어요/);
  invoke.mockResolvedValue({ data: null, error: new FunctionsHttpError({ status: 500 }) } as never);
  await expect(deleteAccount()).rejects.toThrow(/지우지 못했어요/);
  // 로그인이 풀린 것은 지워진 것이 아니다. 지워졌다고 믿게 하면 안 된다.
  invoke.mockResolvedValue({ data: null, error: new FunctionsHttpError({ status: 401 }) } as never);
  await expect(deleteAccount()).rejects.toThrow(/로그인이 풀려서/);
  expect(signOut).not.toHaveBeenCalled();
});

test('이미 지운 계정이면 로그아웃만 한다', async () => {
  invoke.mockResolvedValue({ data: null, error: new FunctionsHttpError({ status: 410 }) } as never);
  await deleteAccount();
  expect(signOut).toHaveBeenCalled();
});

test('계정은 지웠는데 로그아웃하지 못하면 알려준다', async () => {
  jest.mocked(signOut).mockResolvedValue({ ok: false, message: 'x' });
  await expect(deleteAccount()).rejects.toThrow(/껐다가 다시 켜 주세요/);
});
