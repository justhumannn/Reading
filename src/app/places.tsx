import { useRouter } from 'expo-router';

import { PlacesMapScreen } from '@/features/sharing/PlacesMapScreen';

export default function PlacesRoute() {
  const router = useRouter();
  return <PlacesMapScreen onOpenPlace={(id) => router.push({ pathname: '/place/[id]', params: { id } })} />;
}
