import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

import { requestLoginCode, signOut, verifyLoginCode } from './authService';

jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { signInWithOtp: jest.fn(), verifyOtp: jest.fn(), signOut: jest.fn() } },
}));

const auth = jest.mocked(supabase.auth);
const respond = (error: Error | null) => ({ data: { user: null, session: null }, error }) as never;

beforeEach(() => jest.clearAllMocks());

test('이메일의 공백과 대문자를 정리해 코드를 요청한다', async () => {
  auth.signInWithOtp.mockResolvedValue(respond(null));
  expect(await requestLoginCode('  Reader@Example.com ', 'human')).toEqual({ ok: true, email: 'reader@example.com' });
  expect(auth.signInWithOtp).toHaveBeenCalledWith({ email: 'reader@example.com', options: { captchaToken: 'human' } });
});

test('잘못된 이메일은 서버에 보내지 않는다', async () => {
  expect(await requestLoginCode('reader@')).toEqual({ ok: false, message: '이메일 주소를 다시 확인해 주세요.' });
  expect(auth.signInWithOtp).not.toHaveBeenCalled();
});

test('6자리 숫자가 아닌 코드는 서버에 보내지 않는다', async () => {
  expect(await verifyLoginCode('reader@example.com', '12a')).toEqual({ ok: false, message: '메일로 받은 숫자 6자리를 입력해 주세요.' });
  expect(auth.verifyOtp).not.toHaveBeenCalled();
});

test('올바른 코드로 로그인한다', async () => {
  auth.verifyOtp.mockResolvedValue(respond(null));
  expect(await verifyLoginCode('reader@example.com', ' 123456 ')).toEqual({ ok: true });
  expect(auth.verifyOtp).toHaveBeenCalledWith({ email: 'reader@example.com', token: '123456', type: 'email' });
});

test.each([
  ['만료되었거나 틀린 코드', new AuthApiError('expired', 403, 'otp_expired'), /올바르지 않거나 만료/],
  ['잦은 요청', new AuthApiError('slow down', 429, 'over_email_send_rate_limit'), /잠시 후/],
  ['사람 확인 실패', new AuthApiError('captcha', 400, 'captcha_failed'), /사람인지 확인하지 못했어요/],
  ['네트워크 오류', new AuthRetryableFetchError('failed', 0), /인터넷 연결/],
  ['알 수 없는 오류', new AuthApiError('db exploded at 10.0.0.1', 500, 'unexpected_failure'), /문제가 생겼어요/],
])('%s는 이해할 수 있는 문구로 바꾼다', async (_name, error, expected) => {
  auth.verifyOtp.mockResolvedValue(respond(error));
  const result = await verifyLoginCode('reader@example.com', '123456');
  expect(result).toEqual({ ok: false, message: expect.stringMatching(expected) });
  expect(JSON.stringify(result)).not.toContain(error.message);
});

test('예외가 발생해도 앱이 멈추지 않는다', async () => {
  auth.signInWithOtp.mockRejectedValue(new Error('boom'));
  expect(await requestLoginCode('reader@example.com')).toEqual({ ok: false, message: expect.stringMatching(/문제가 생겼어요/) });
});

test('이 기기에서만 로그아웃한다', async () => {
  auth.signOut.mockResolvedValue({ error: null });
  expect(await signOut()).toEqual({ ok: true });
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
});
