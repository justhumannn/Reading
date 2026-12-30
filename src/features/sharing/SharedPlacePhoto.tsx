import { useQuery } from '@tanstack/react-query';
import { Image, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { useImageSize } from '@/lib/useImageSize';
import { colors, radius } from '@/theme';

import { fetchSharedPhoto } from './sharingService';
import { SHARED_PHOTO_STALE_MS } from './usePinPhotos';

/** 사진의 크기를 알기 전에 비워 두는 자리의 비율. 휴대폰 카메라는 대개 3:4로 찍는다. */
const DEFAULT_RATIO = 3 / 4;

/** 이 장소에서 책과 함께 찍은 사진. 화면에 가까이 온 줄만 받도록 줄마다 따로 부른다. */
export function SharedPlacePhoto({ entryId, title }: { entryId: string; title: string }) {
  const { data: url, isError, isFetching, refetch } = useQuery({
    queryKey: ['shared-photo', 'place', entryId], queryFn: () => fetchSharedPhoto(entryId, 'place'), staleTime: SHARED_PHOTO_STALE_MS, retry: false,
  });
  const size = useImageSize(url ?? null);
  if (isError && !isFetching) {
    return (
      <View style={styles.retry}>
        <Button variant="plain" label="장소 사진 다시 불러오기" accessibilityLabel={`${title}, 장소 사진 다시 불러오기`} onPress={() => refetch()} />
      </View>
    );
  }
  const shape = [styles.photo, { aspectRatio: size ? size.width / size.height : DEFAULT_RATIO }];
  return url ? <Image accessibilityLabel={`이 장소에서 찍은 ${title}`} source={{ uri: url }} resizeMode="contain" style={shape} /> : <View style={[shape, styles.waiting]} />;
}

const styles = StyleSheet.create({
  photo: { maxWidth: '100%', height: 280, alignSelf: 'flex-start', marginTop: 12 },
  waiting: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.emptySlot, borderRadius: radius },
  // 버튼의 안쪽 여백만큼 당겨 글자를 왼쪽에 맞춘다.
  retry: { alignSelf: 'flex-start', marginLeft: -12 },
});
