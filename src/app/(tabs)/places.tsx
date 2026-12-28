import { useRouter } from 'expo-router';

import { PlacesMapScreen } from '@/features/sharing/PlacesMapScreen';
import { usePlacesVisit } from '@/features/sharing/usePlacesVisit';

export default function PlacesRoute() {
  const router = useRouter();
  const visit = usePlacesVisit();
  return <PlacesMapScreen key={visit} onOpenPlace={(id) => router.push({ pathname: '/place/[id]', params: { id } })} />;
}
