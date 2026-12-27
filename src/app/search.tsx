import { useLocalSearchParams, useRouter } from 'expo-router';

import { toEditionParams } from '@/features/search/routeParams';
import { SearchScreen } from '@/features/search/SearchScreen';

export default function SearchRoute() {
  const router = useRouter();
  const { query } = useLocalSearchParams<{ query?: string }>();
  return (
    <SearchScreen
      initialQuery={query}
      onSelectBook={(book) => router.push({ pathname: '/editions', params: toEditionParams(book) })}
      onSelectIsbn={(isbn13) => router.push({ pathname: '/editions', params: { isbn13 } })}
      onScan={() => router.push('/scan')}
      onRegister={(title) => router.push({ pathname: '/register', params: { title } })}
    />
  );
}
