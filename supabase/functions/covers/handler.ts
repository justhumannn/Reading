import { Buffer } from 'node:buffer';

import { z } from 'zod';

import { CORS_HEADERS, readBody } from '../_shared/http.ts';

const STATUS_BY_CODE = { unauthorized: 401, invalid_request: 400, not_found: 404, internal: 500 } as const;

const requestSchema = z.object({ entryId: z.guid() });

type Deps = {
  /** 이 사람에게 보여도 되는 공개된 표지인지. 로그인하지 않았으면 null. */
  isCoverShared(authorization: string, entryId: string): Promise<boolean | null>;
  loadCover(entryId: string): Promise<Uint8Array | null>;
  logError(message: string, error: unknown): void;
};

const failure = (code: keyof typeof STATUS_BY_CODE, status: number = STATUS_BY_CODE[code]) =>
  Response.json({ success: false, data: null, error: { code } }, { status, headers: CORS_HEADERS });

/** 공개한 책의 표지를 사진의 내용만 내준다. 누가 언제 올렸는지 알 수 있는 경로와 시각은 응답에 담지 않는다. */
export function createHandler({ isCoverShared, loadCover, logError }: Deps) {
  const run = async (request: Request): Promise<Response> => {
    const authorization = request.headers.get('Authorization');
    if (!authorization) return failure('unauthorized');
    const parsed = requestSchema.safeParse(await readBody(request));
    if (!parsed.success) return failure('invalid_request');
    const { entryId } = parsed.data;

    const isShared = await isCoverShared(authorization, entryId);
    if (isShared === null) return failure('unauthorized');
    const cover = isShared ? await loadCover(entryId) : null;
    if (!cover) return failure('not_found');
    return Response.json({ success: true, data: { jpegBase64: Buffer.from(cover).toString('base64') }, error: null }, { headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } });
  };

  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
    if (request.method !== 'POST') return failure('invalid_request', 405);
    try {
      return await run(request);
    } catch (error) {
      logError('표지 함수 오류', error);
      return failure('internal');
    }
  };
}
