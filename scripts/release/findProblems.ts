import { parseMapKey, parseSiteKey } from '../../src/lib/publicKeys.ts';
import { missingOperatorFields, type Operator } from '../../src/features/legal/operator.ts';

export type ReleaseEnv = Record<string, string | undefined>;

/** 내 컴퓨터나 공유기 안에서만 열리는 주소. */
const LOCAL_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\.local$/;

function isPublicAddress(value: string | undefined): boolean {
  if (!value || !URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  return protocol === 'https:' && !LOCAL_HOST.test(hostname);
}

/** 스토어에 올리면 안 되는 까닭. 없으면 빈 배열. 값 자체는 적지 않는다. */
export function findProblems(operator: Operator, env: ReleaseEnv): string[] {
  const missing = missingOperatorFields(operator);
  return [
    missing.length > 0 && `src/features/legal/operator.ts에 채울 것: ${missing.join(', ')}`,
    !isPublicAddress(env.EXPO_PUBLIC_SUPABASE_URL) && 'EXPO_PUBLIC_SUPABASE_URL에 호스팅 Supabase의 https 주소가 필요합니다.',
    !env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_') && 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY에 sb_publishable_로 시작하는 공개용 키가 필요합니다.',
    !parseMapKey(env.EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY) && 'EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY가 없거나 모양이 다르면 지도가 열리지 않습니다.',
    !parseSiteKey(env.EXPO_PUBLIC_TURNSTILE_SITE_KEY) && 'EXPO_PUBLIC_TURNSTILE_SITE_KEY가 없거나 모양이 다르면 자동 프로그램이 로그인 메일을 마구 보낼 수 있습니다.',
  ].filter((problem) => problem !== false);
}
