import { useRouter } from 'expo-router';

import { SignInScreen } from '@/features/auth/SignInScreen';

export default function SignInRoute() {
  const router = useRouter();
  return <SignInScreen onOpenPrivacy={() => router.push({ pathname: '/legal/[document]', params: { document: 'privacy' } })} />;
}
