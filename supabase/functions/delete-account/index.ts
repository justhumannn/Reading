import { createClient } from '@supabase/supabase-js';

import { AccountGoneError, createHandler } from './handler.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

const BUCKET = 'book-photos';
/** 인증 서버가 토큰을 거절했을 때의 상태. 연결 오류(0)나 잦은 요청(429)은 거절이 아니다. */
const REJECTED = [401, 403];

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} 환경 변수가 없습니다`);
  return value;
}

const admin = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });

Deno.serve(createHandler({
  // 토큰만 믿지 않고 인증 서버에 물어, 이미 로그아웃하거나 지운 계정을 가려낸다.
  findUser: async (token) => {
    const { data, error } = await admin.auth.getUser(token);
    if (error?.code === 'user_not_found') throw new AccountGoneError();
    if (error && !REJECTED.includes(error.status ?? 0)) throw error;
    return data.user?.id ?? null;
  },
  listPhotos: async (userId) => {
    const { data, error } = await admin.rpc('user_photo_paths', { p_user_id: userId });
    if (error) throw error;
    return data as string[];
  },
  removePhotos: async (paths) => {
    const { error } = await admin.storage.from(BUCKET).remove(paths);
    if (error) throw error;
  },
  deleteUser: async (userId) => {
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) throw error;
  },
  logError: (message, error) => console.error(message, error instanceof Error ? `${error.name}: ${error.message}` : JSON.stringify(error)),
}));
