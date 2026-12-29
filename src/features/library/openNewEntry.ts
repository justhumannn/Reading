import type { useRouter } from 'expo-router';

/** 담자마자 기록을 쓰되, 뒤로 가면 검색이 아니라 서재가 나오게 한다. 홈은 다 읽은 책부터 보여주므로 방금 담은 책이 안 보일 수 있다. */
export function openNewEntry(router: Pick<ReturnType<typeof useRouter>, 'dismissTo' | 'push'>, entryId: string): void {
  router.dismissTo('/library');
  router.push({ pathname: '/entry/[id]', params: { id: entryId } });
}
