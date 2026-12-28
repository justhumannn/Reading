import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { z } from 'zod';

import { supabase } from '@/lib/supabase';

type Failure = { ok: false; message: string };
export type AuthResult = { ok: true } | Failure;
export type LoginCodeRequestResult = { ok: true; email: string } | Failure;

export const LOGIN_CODE_LENGTH = 6;

const TOO_MANY_REQUESTS = 429;
const UNKNOWN_ERROR_MESSAGE = '문제가 생겼어요. 잠시 후 다시 시도해 주세요.';

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());
const codeSchema = z.string().trim().regex(new RegExp(`^\\d{${LOGIN_CODE_LENGTH}}$`));

const fail = (message: string): Failure => ({ ok: false, message });

function describeError(error: unknown): string {
  if (isAuthRetryableFetchError(error)) return '인터넷 연결을 확인하고 다시 시도해 주세요.';
  if (!isAuthApiError(error)) return UNKNOWN_ERROR_MESSAGE;
  if (error.code === 'otp_expired') return '코드가 올바르지 않거나 만료됐어요.';
  if (error.code === 'captcha_failed') return '사람인지 확인하지 못했어요. 다시 시도해 주세요.';
  if (error.status === TOO_MANY_REQUESTS) return '요청이 너무 잦아요. 잠시 후 다시 시도해 주세요.';
  return UNKNOWN_ERROR_MESSAGE;
}

async function runAuthRequest(request: () => Promise<{ error: unknown }>): Promise<AuthResult> {
  try {
    const { error } = await request();
    return error ? fail(describeError(error)) : { ok: true };
  } catch (error) {
    return fail(describeError(error));
  }
}

export async function requestLoginCode(rawEmail: string, captchaToken?: string): Promise<LoginCodeRequestResult> {
  const email = emailSchema.safeParse(rawEmail);
  if (!email.success) return fail('이메일 주소를 다시 확인해 주세요.');
  const result = await runAuthRequest(() => supabase.auth.signInWithOtp({ email: email.data, options: { captchaToken } }));
  return result.ok ? { ok: true, email: email.data } : result;
}

export async function verifyLoginCode(email: string, rawCode: string): Promise<AuthResult> {
  const code = codeSchema.safeParse(rawCode);
  if (!code.success) return fail(`메일로 받은 숫자 ${LOGIN_CODE_LENGTH}자리를 입력해 주세요.`);
  return runAuthRequest(() => supabase.auth.verifyOtp({ email, token: code.data, type: 'email' }));
}

export function signOut(): Promise<AuthResult> {
  return runAuthRequest(() => supabase.auth.signOut({ scope: 'local' }));
}
