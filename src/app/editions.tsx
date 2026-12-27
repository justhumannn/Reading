import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { EditionScreen } from '@/features/search/EditionScreen';
import { openNewEntry } from '@/features/library/openNewEntry';
import { parseEditionTarget } from '@/features/search/routeParams';

export default function EditionsRoute() {
  const router = useRouter();
  const target = parseEditionTarget(useLocalSearchParams());
  if (!target) return <Redirect href="/search" />;
  return (
    <EditionScreen
      target={target}
      onAdded={(entryId) => openNewEntry(router, entryId)}
      onSearchTitle={(title) => router.push({ pathname: '/search', params: title ? { query: title } : {} })}
    />
  );
}
