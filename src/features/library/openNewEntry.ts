import type { useRouter } from 'expo-router';

/** 담자마자 기록을 쓰되, 뒤로 가면 검색이 아니라 서재가 나오게 한다. */
export function openNewEntry(router: Pick<ReturnType<typeof useRouter>, 'dismissTo' | 'push'>, entryId: string): void {
  router.dismissTo('/');
  router.push({ pathname: '/entry/[id]', params: { id: entryId } });
}
