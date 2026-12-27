import type { BookService } from './bookService.ts';
import { type BookErrorCode, requestSchema } from './contract.ts';
import { BookApiError } from './errors.ts';

const STATUS_BY_CODE: Record<BookErrorCode, number> = {
  unauthorized: 401, invalid_request: 400, not_found: 404, rate_limited: 429, busy: 503, not_configured: 503, unavailable: 502, internal: 500,
};

// 쿠키가 아니라 Authorization 헤더로 인증하므로 모든 출처를 허용해도 된다. 웹 미리보기에 필요하다.
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_BODY_LENGTH = 4096;

type Deps = {
  authenticate(token: string): Promise<string | null>;
  service: BookService;
  logError(message: string, error: unknown): void;
};

const failure = (code: BookErrorCode, status = STATUS_BY_CODE[code]) =>
  Response.json({ success: false, data: null, error: { code } }, { status, headers: CORS_HEADERS });

async function readBody(request: Request): Promise<unknown> {
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY_LENGTH) return null;
  const text = await request.text();
  if (text.length > MAX_BODY_LENGTH) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function createHandler({ authenticate, service, logError }: Deps) {
  const run = async (request: Request): Promise<unknown> => {
    const token = /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '')?.[1];
    const userId = token ? await authenticate(token) : null;
    if (!userId) throw new BookApiError('unauthorized', '로그인하지 않음');

    const parsed = requestSchema.safeParse(await readBody(request));
    if (!parsed.success) throw new BookApiError('invalid_request', '잘못된 요청');
    const input = parsed.data;
    if (input.action === 'search') return service.search(input, userId);
    if (input.action === 'lookup') return service.lookup(input, userId);
    if (input.action === 'details') return service.details(input, userId);
    return service.register(input, userId);
  };

  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
    if (request.method !== 'POST') return failure('invalid_request', 405);
    try {
      return Response.json({ success: true, data: await run(request), error: null }, { headers: CORS_HEADERS });
    } catch (error) {
      if (error instanceof BookApiError) return failure(error.code);
      logError('책 검색 함수 오류', error);
      return failure('internal');
    }
  };
}
