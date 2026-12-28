import { useRouter } from 'expo-router';

import { LibraryScreen } from '@/features/library/LibraryScreen';

export default function LibraryRoute() {
  const router = useRouter();
  return (
    <LibraryScreen
      onFindBook={() => router.push('/search')}
      onBrowsePlaces={() => router.push('/places')}
      onOpenAccount={() => router.push('/account')}
      onOpenEntry={(id) => router.push({ pathname: '/entry/[id]', params: { id } })}
    />
  );
}
