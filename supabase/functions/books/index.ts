import { createClient } from '@supabase/supabase-js';

import { createBookService } from './bookService.ts';
import { createHandler } from './handler.ts';
import { createNationalLibrarySource } from './nationalLibrary.ts';
import { createStore } from './store.ts';
import { createYes24Source } from './yes24.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} 환경 변수가 없습니다`);
  return value;
}

const logError = (message: string, error: unknown) =>
  console.error(message, error instanceof Error ? `${error.name}: ${error.message}` : JSON.stringify(error));

const admin = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
});
/** 개발용 모의 키일 때만 주소를 바꿀 수 있다. 진짜 키가 다른 곳으로 나가는 일을 막는다. */
const resolveBaseUrl = (key: string, overrideName: string, official: string) =>
  (key === 'mock' ? Deno.env.get(overrideName) : undefined) ?? official;

const yes24Key = Deno.env.get('YES24_API_KEY');
const nationalLibraryKey = Deno.env.get('NL_API_KEY');

Deno.serve(createHandler({
  authenticate: async (token) => (await admin.auth.getUser(token)).data.user?.id ?? null,
  service: createBookService({
    ...createStore(admin),
    yes24: yes24Key
      ? createYes24Source({ apiKey: yes24Key, baseUrl: resolveBaseUrl(yes24Key, 'YES24_BASE_URL', 'https://apis.yes24.com/v1'), fetch })
      : null,
    nationalLibrary: nationalLibraryKey
      ? createNationalLibrarySource({ apiKey: nationalLibraryKey, baseUrl: resolveBaseUrl(nationalLibraryKey, 'NL_BASE_URL', 'https://www.nl.go.kr/seoji'), fetch })
      : null,
    cacheNamespace: yes24Key === 'mock' || nationalLibraryKey === 'mock' ? 'mock' : 'live',
    logError,
    wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  }),
  logError,
}));
