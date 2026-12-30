import { type QueryClient, queryOptions } from '@tanstack/react-query';

import { DOCUMENT_VERSIONS } from '@/features/legal/documents';
import { confirm } from '@/lib/confirm';

import { type ConsentDocument, type Consents, fetchConsents, giveConsent } from './accountService';

/** 로그아웃하면 캐시를 모두 비우므로, 다음 사람에게 이어지지 않는다. */
export const consentsQuery = queryOptions({ queryKey: ['consents'], queryFn: fetchConsents, staleTime: Infinity });

/** 지금 판에 동의했는지. 문서가 바뀌면 다시 물어야 한다. */
export const hasAgreed = (consents: Consents | undefined, document: ConsentDocument): boolean => consents?.[document] === DOCUMENT_VERSIONS[document];

export async function hasLocationConsent(client: QueryClient): Promise<boolean> {
  return hasAgreed(await client.ensureQueryData(consentsQuery), 'location');
}

/** 위치를 처음 쓰려 할 때 묻는다. 동의하지 않으면 false. */
export async function askLocationConsent(client: QueryClient): Promise<boolean> {
  const isAgreed = await confirm({
    title: '위치기반서비스 이용약관에 동의할까요?',
    message: '지금 위치는 주변 장소를 찾고 지도를 열 때만 서버에 보내고 저장하지 않아요. 지도에서 보는 곳은 카카오에 전해져요. 약관은 ‘마이 페이지’에서 읽고, 동의도 거기서 거둘 수 있어요.',
    confirmLabel: '동의하기',
    isDestructive: false,
  });
  if (!isAgreed) return false;
  await giveConsent('location', DOCUMENT_VERSIONS.location);
  await client.invalidateQueries({ queryKey: consentsQuery.queryKey });
  return true;
}
