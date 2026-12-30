import { useQueries } from '@tanstack/react-query';

import type { PinPhotos } from './placesMapPage';
import type { SharedPlace } from './sharedPlace';
import { fetchPinPhoto } from './sharingService';

/** 남이 찍은 사진을 다시 받기까지의 시간. 그사이 가려지거나 바뀐 사진이 너무 오래 남지 않게 한다. */
export const SHARED_PHOTO_STALE_MS = 10 * 60 * 1000;
/** 지도가 무거워지지 않도록, 책이 많은 곳부터 이만큼만 사진을 띄운다. 나머지는 권수만 보인다. */
const MAX_PHOTO_PINS = 30;

/** 핀에 넣을 사진. 아직 받지 못했거나 실패한 곳은 빠지고, 그동안 핀에는 권수만 보인다. */
export function usePinPhotos(places: SharedPlace[]): PinPhotos {
  const targets = places.flatMap(({ id, photoEntryId }) => (photoEntryId ? [{ id, photoEntryId }] : [])).slice(0, MAX_PHOTO_PINS);
  const photos = useQueries({
    queries: targets.map(({ photoEntryId }) => ({
      queryKey: ['shared-photo', 'pin', photoEntryId], queryFn: () => fetchPinPhoto(photoEntryId), staleTime: SHARED_PHOTO_STALE_MS, retry: false,
    })),
  });
  return Object.fromEntries(targets.map(({ id }, index) => [id, photos[index]?.data]));
}
