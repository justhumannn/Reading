import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { z } from 'zod';

import { SharedPlaceScreen } from '@/features/sharing/SharedPlaceScreen';

export default function PlaceRoute() {
  const router = useRouter();
  const { data: id } = z.guid().safeParse(useLocalSearchParams().id);
  if (!id) return <Redirect href="/" />;
  return <SharedPlaceScreen placeId={id} onBrowse={() => router.dismissTo('/places')} />;
}
