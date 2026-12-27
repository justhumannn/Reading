import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { z } from 'zod';

import { EditBookScreen } from '@/features/library/EditBookScreen';

export default function EditBookRoute() {
  const router = useRouter();
  const { data: id } = z.guid().safeParse(useLocalSearchParams().id);
  if (!id) return <Redirect href="/" />;
  return <EditBookScreen entryId={id} onDone={() => router.dismissTo({ pathname: '/entry/[id]', params: { id } })} />;
}
