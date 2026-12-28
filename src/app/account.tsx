import { useRouter } from 'expo-router';

import { AccountScreen } from '@/features/account/AccountScreen';
import { useSession } from '@/features/auth/SessionProvider';

export default function AccountRoute() {
  const router = useRouter();
  const { state } = useSession();
  // 계정을 지우거나 로그아웃한 뒤 화면이 넘어가기까지 잠깐 비어 있다.
  if (state.status !== 'signedIn') return null;
  return <AccountScreen email={state.session.user.email ?? ''} onOpenDocument={(document) => router.push({ pathname: '/legal/[document]', params: { document } })} />;
}
