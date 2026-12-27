import { useLocalSearchParams, useRouter } from 'expo-router';

import { openNewEntry } from '@/features/library/openNewEntry';
import { ManualBookScreen } from '@/features/search/ManualBookScreen';

export default function RegisterRoute() {
  const router = useRouter();
  const { title } = useLocalSearchParams<{ title?: string }>();
  return <ManualBookScreen initialTitle={typeof title === 'string' ? title : ''} onAdded={(entryId) => openNewEntry(router, entryId)} />;
}
