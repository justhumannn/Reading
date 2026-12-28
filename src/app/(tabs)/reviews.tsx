import { useRouter } from 'expo-router';

import { ReviewsScreen } from '@/features/library/ReviewsScreen';

export default function ReviewsRoute() {
  const router = useRouter();
  return <ReviewsScreen onOpenEntry={(id) => router.push({ pathname: '/entry/[id]', params: { id } })} />;
}
