import { useRouter } from 'expo-router';

import { HomeScreen } from '@/features/library/HomeScreen';

export default function HomeRoute() {
  const router = useRouter();
  return (
    <HomeScreen
      onFindBook={() => router.push('/search')}
      onScan={() => router.push('/scan')}
      onOpenEntry={(id) => router.push({ pathname: '/entry/[id]', params: { id } })}
    />
  );
}
