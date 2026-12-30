import { createClient } from '@supabase/supabase-js';

import { createHandler } from './handler.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

const BUCKET = 'book-photos';
const NOT_ALLOWED = '42501';
const OPTIONS = { auth: { persistSession: false, autoRefreshToken: false } };

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} 환경 변수가 없습니다`);
  return value;
}

const url = requireEnv('SUPABASE_URL');
const anonKey = requireEnv('SUPABASE_ANON_KEY');
const admin = createClient(url, requireEnv('SUPABASE_SERVICE_ROLE_KEY'), OPTIONS);

Deno.serve(createHandler({
  // 차단하거나 신고한 책인지도 가려야 하므로, 요청한 사람의 권한으로 묻는다.
  findShared: async (authorization, entryIds, kind) => {
    const viewer = createClient(url, anonKey, { ...OPTIONS, global: { headers: { Authorization: authorization } } });
    const { data, error, status } = await viewer.rpc('shared_photos', { p_entry_ids: entryIds, p_kind: kind });
    if (status === 401 || error?.code === NOT_ALLOWED) return null;
    if (error) throw error;
    return data as string[];
  },
  findOwners: async (entryIds) => {
    const { data, error } = await admin.from('library_entries').select('id, user_id').in('id', entryIds);
    if (error) throw error;
    return new Map(data.map(({ id, user_id }) => [id as string, user_id as string]));
  },
  loadPhoto: async (path) => {
    const { data, error } = await admin.storage.from(BUCKET).download(path);
    if (error) throw error;
    return new Uint8Array(await data.arrayBuffer());
  },
  logError: (message, error) => console.error(message, error instanceof Error ? `${error.name}: ${error.message}` : JSON.stringify(error)),
}));
