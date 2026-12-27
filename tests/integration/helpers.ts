import { createClient } from '@supabase/supabase-js';

const API_URL = process.env.TEST_SUPABASE_URL ?? 'http://127.0.0.1:54321';
const MAIL_URL = process.env.TEST_MAILPIT_URL ?? 'http://127.0.0.1:54324';
// 로컬 Supabase가 모든 설치본에 똑같이 쓰는 공개용 키다.
const PUBLISHABLE_KEY = process.env.TEST_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';

export const RESEND_INTERVAL_MS = 1100; // config.jsonc의 max_frequency(1초)보다 조금 길게
export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const newClient = () => createClient(API_URL, PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
export const uniqueEmail = (name: string) => `${name}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

async function readLoginMail(email: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const query = encodeURIComponent(`to:"${email}"`);
    const list = await (await fetch(`${MAIL_URL}/api/v1/search?query=${query}`)).json();
    if (list.messages?.length) {
      return (await (await fetch(`${MAIL_URL}/api/v1/message/${list.messages[0].ID}`)).json()) as { HTML: string; Subject: string };
    }
    await wait(250);
  }
  throw new Error(`${email}로 온 메일이 없습니다`);
}

export async function signIn(email: string) {
  const client = newClient();
  const requested = await client.auth.signInWithOtp({ email });
  if (requested.error) throw requested.error;
  const mail = await readLoginMail(email);
  const code = /\b(\d{6})\b/.exec(mail.HTML.replace(/<[^>]+>/g, ' '))?.[1];
  if (!code) throw new Error('메일에 6자리 코드가 없습니다. db:start 직후라면 메일 템플릿을 불러올 때까지 몇 초 뒤에 다시 실행하세요.');
  const verified = await client.auth.verifyOtp({ email, token: code, type: 'email' });
  if (verified.error) throw verified.error;
  return { client, mail };
}
