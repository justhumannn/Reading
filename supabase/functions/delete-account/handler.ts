import { CORS_HEADERS } from '../_shared/http.ts';

const STATUS_BY_CODE = { unauthorized: 401, invalid_request: 405, account_gone: 410, internal: 500 } as const;
/** 한 번에 1000장씩, 서재 하나가 가질 수 있는 사진보다 넉넉하게 돈다. */
const MAX_ROUNDS = 50;

/** 토큰은 맞지만 계정이 이미 없다. 앱은 이 답을 받았을 때만 지워졌다고 여긴다. */
export class AccountGoneError extends Error {}

type Deps = {
  /** 토큰의 주인. 로그인하지 않았으면 null, 이미 지운 계정이면 AccountGoneError. */
  findUser(token: string): Promise<string | null>;
  /** 남은 사진의 경로를 일부만 준다. 없으면 빈 배열. */
  listPhotos(userId: string): Promise<string[]>;
  removePhotos(paths: string[]): Promise<void>;
  deleteUser(userId: string): Promise<void>;
  logError(message: string, error: unknown): void;
};

const failure = (code: keyof typeof STATUS_BY_CODE) =>
  Response.json({ success: false, data: null, error: { code } }, { status: STATUS_BY_CODE[code], headers: CORS_HEADERS });

/** 요청한 사람의 사진과 계정을 지운다. 기록은 계정을 지우면 DB가 함께 지운다. */
export function createHandler({ findUser, listPhotos, removePhotos, deleteUser, logError }: Deps) {
  const removeAllPhotos = async (userId: string): Promise<void> => {
    for (let round = 0; round < MAX_ROUNDS; round += 1) {
      const paths = await listPhotos(userId);
      if (paths.length === 0) return;
      await removePhotos(paths);
    }
    throw new Error('사진이 지워지지 않습니다');
  };

  const run = async (request: Request): Promise<Response> => {
    const token = /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '')?.[1];
    const userId = token ? await findUser(token) : null;
    if (!userId) return failure('unauthorized');
    // 계정부터 지우면 사진을 지우다 실패했을 때 다시 시도할 사람이 없다.
    await removeAllPhotos(userId);
    await deleteUser(userId);
    // 지우는 사이에 다른 기기가 올린 사진. 계정은 이미 지워졌으므로, 실패하면 운영자가 치우도록 남긴다.
    await removeAllPhotos(userId).catch((error) => logError(`지운 계정 ${userId}의 사진이 남았습니다`, error));
    return Response.json({ success: true, data: null, error: null }, { headers: CORS_HEADERS });
  };

  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
    if (request.method !== 'POST') return failure('invalid_request');
    try {
      return await run(request);
    } catch (error) {
      if (error instanceof AccountGoneError) return failure('account_gone');
      logError('계정 삭제 함수 오류', error);
      return failure('internal');
    }
  };
}
