import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { consentsQuery } from '@/features/account/consents';
import { ConsentScreen } from '@/features/account/ConsentScreen';

export default function ConsentRoute() {
  const router = useRouter();
  const { data: consents = {} } = useQuery(consentsQuery);
  return <ConsentScreen consents={consents} onOpenDocument={(document) => router.push({ pathname: '/legal/[document]', params: { document } })} />;
}
