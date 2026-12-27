import { useRouter } from 'expo-router';

import { ScanScreen } from '@/features/search/ScanScreen';

export default function ScanRoute() {
  const router = useRouter();
  return (
    <ScanScreen
      onScanned={(isbn13) => router.replace({ pathname: '/editions', params: { isbn13 } })}
      onTypeInstead={() => (router.canGoBack() ? router.back() : router.replace('/search'))}
    />
  );
}
