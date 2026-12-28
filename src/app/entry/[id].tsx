import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { z } from 'zod';

import { EntryScreen } from '@/features/library/EntryScreen';

export default function EntryRoute() {
  const router = useRouter();
  const { data: id } = z.guid().safeParse(useLocalSearchParams().id);
  if (!id) return <Redirect href="/" />;
  return (
    <EntryScreen
      entryId={id}
      onDone={() => (router.canGoBack() ? router.back() : router.replace('/library'))}
      onEditInfo={() => router.push({ pathname: '/edit-book/[id]', params: { id } })}
    />
  );
}
