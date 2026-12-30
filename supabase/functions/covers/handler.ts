import { Buffer } from 'node:buffer';

import { z } from 'zod';

import { CORS_HEADERS, readBody } from '../_shared/http.ts';

const STATUS_BY_CODE = { unauthorized: 401, invalid_request: 400, not_found: 404, internal: 500 } as const;
/** 앱의 sharingService.ts가 한 번에 묶는 수와 같다. */
const MAX_PINS = 20;

const requestSchema = z.union([
  z.strictObject({ entryId: z.guid(), kind: z.enum(['cover', 'place']).default('cover') }),
  z.strictObject({ pinEntryIds: z.array(z.guid()).min(1).max(MAX_PINS) }),
]);

/** 공개할 수 있는 사진. 책등은 공개하지 않는다. */
export type SharedKind = 'cover' | 'place';

type Deps = {
  /** 이 사람에게 보여도 되는 사진이 있는 책만 골라 준다. 로그인하지 않았으면 null. */
  findShared(authorization: string, entryIds: string[], kind: SharedKind): Promise<string[] | null>;
  /** 책마다 주인의 번호. 사라진 책은 빠진다. */
  findOwners(entryIds: string[]): Promise<Map<string, string>>;
  loadPhoto(path: string): Promise<Uint8Array>;
  logError(message: string, error: unknown): void;
};

const failure = (code: keyof typeof STATUS_BY_CODE, status: number = STATUS_BY_CODE[code]) =>
  Response.json({ success: false, data: null, error: { code } }, { status, headers: CORS_HEADERS });

const success = (data: object) =>
  Response.json({ success: true, data, error: null }, { headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } });

const toBase64 = (photo: Uint8Array) => Buffer.from(photo).toString('base64');

/** 공개한 책의 표지와 장소 사진을 내용만 내준다. 누가 언제 올렸는지 알 수 있는 경로와 시각은 응답에 담지 않는다. */
export function createHandler({ findShared, findOwners, loadPhoto, logError }: Deps) {
  /** 보여도 되는 사진의 경로. 로그인하지 않았으면 null. */
  const findPaths = async (authorization: string, entryIds: string[], kind: SharedKind, fileName: string) => {
    const shared = await findShared(authorization, entryIds, kind);
    if (!shared) return null;
    if (shared.length === 0) return [];
    const owners = await findOwners(shared);
    return shared.flatMap((entryId) => (owners.has(entryId) ? [{ entryId, path: `${owners.get(entryId)}/${entryId}/${fileName}` }] : []));
  };

  const sendPhoto = async (authorization: string, entryId: string, kind: SharedKind): Promise<Response> => {
    const paths = await findPaths(authorization, [entryId], kind, `${kind}.jpg`);
    if (!paths) return failure('unauthorized');
    const [photo] = paths;
    return photo ? success({ jpegBase64: toBase64(await loadPhoto(photo.path)) }) : failure('not_found');
  };

  const sendPins = async (authorization: string, entryIds: string[]): Promise<Response> => {
    const paths = await findPaths(authorization, entryIds, 'place', 'place-thumb.jpg');
    if (!paths) return failure('unauthorized');
    // 한 장을 읽지 못했다고 다른 핀의 사진까지 버리지 않는다.
    const photos = await Promise.all(paths.map(async ({ entryId, path }) => {
      try {
        return [{ entryId, jpegBase64: toBase64(await loadPhoto(path)) }];
      } catch (error) {
        logError('핀 사진을 읽지 못했습니다', error);
        return [];
      }
    }));
    return success({ photos: photos.flat() });
  };

  const run = async (request: Request): Promise<Response> => {
    const authorization = request.headers.get('Authorization');
    if (!authorization) return failure('unauthorized');
    const { data } = requestSchema.safeParse(await readBody(request));
    if (!data) return failure('invalid_request');
    return 'pinEntryIds' in data ? sendPins(authorization, data.pinEntryIds) : sendPhoto(authorization, data.entryId, data.kind);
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
