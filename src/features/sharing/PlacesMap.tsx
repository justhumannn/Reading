import { useEffect, useMemo, useState } from 'react';

import { PageFrame } from '@/components/PageFrame';
import { parseMapKey } from '@/lib/publicKeys';
import { MapNotice } from '@/features/places/PinMap';
import type { Coords } from '@/features/places/place';

import { buildPlacesMapPage, type PinPhotos, readPlacesMessage, toPins } from './placesMapPage';
import { type Bounds, boundsAround, roundBounds, type SharedPlace } from './sharedPlace';

type Props = {
  /** 처음 보여줄 자리. 모르면 전국을 보여준다. 나중에 바꿔도 지도는 움직이지 않는다. */
  start: Coords | null;
  places: SharedPlace[];
  photos: PinPhotos;
  /** 지도가 보여주는 범위. 지도를 열지 못하면 처음 자리의 둘레를 알려, 목록으로는 볼 수 있게 한다. */
  onView: (bounds: Bounds) => void;
  onPick: (placeId: string) => void;
};

/** 책이 놓인 장소에 권수를 적은 핀과 장소 사진을 꽂은 카카오맵. */
export function PlacesMap({ start, places, photos, onView, onPick }: Props) {
  const mapKey = parseMapKey(process.env.EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY);
  const [first] = useState(start);
  const [status, setStatus] = useState<'opening' | 'open' | 'failed'>('opening');
  const html = useMemo(() => (mapKey ? buildPlacesMapPage(mapKey, first) : null), [mapKey, first]);
  const isUnavailable = html === null || status === 'failed';
  useEffect(() => {
    if (isUnavailable) onView(boundsAround(first));
  }, [isUnavailable, first, onView]);

  if (!html) return <MapNotice text="카카오맵 키가 없어요. README를 보고 .env.local에 넣어 주세요." />;
  if (status === 'failed') return <MapNotice text="지도를 불러오지 못했어요. 가까운 장소는 아래 목록에서 볼 수 있어요." onRetry={() => setStatus('opening')} />;

  const handleMessage = (text: unknown) => {
    const message = readPlacesMessage(text);
    if (message?.type === 'failed') setStatus('failed');
    if (message?.type === 'picked') onPick(message.id);
    if (message?.type === 'viewed') {
      setStatus('open');
      onView(roundBounds(message));
    }
  };
  // 페이지가 열리기 전에 보낸 핀은 사라지므로, 첫 범위를 받은 뒤에 보낸다.
  return <PageFrame title="지도" testID="map-frame" html={html} message={status === 'open' ? toPins(places, photos) : null} onMessage={handleMessage} onFail={() => setStatus('failed')} />;
}
