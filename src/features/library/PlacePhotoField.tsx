import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { clearTempPhotos } from '@/lib/tempPhotos';
import { colors, radius } from '@/theme';

import type { CropArea } from './cropArea';
import type { LibraryEntry } from './entry';
import { PhotoCropperModal } from './PhotoCropperModal';
import { cropPlacePhoto, type Photo, pickPhoto } from './photoPicker';
import type { PlacePhotoEdit } from './placePhoto';
import { usePhotoUrls } from './useLibraryBooks';

type Props = {
  entry: LibraryEntry;
  /** 올려 둔 사진이 지금 고른 장소의 것인지. */
  hasSaved: boolean;
  value: PlacePhotoEdit;
  disabled: boolean;
  onChange: (photo: PlacePhotoEdit) => void;
};

/** 책과 읽은 장소를 함께 찍는 칸. 그 자리에서 찍은 것만 받으려고 앨범은 열지 않는다. 사진은 기록을 저장할 때 올라간다. */
export function PlacePhotoField({ entry, hasSaved, value, disabled, onChange }: Props) {
  const [cropping, setCropping] = useState<Photo | null>(null);
  const [saved] = usePhotoUrls([entry], 'place');
  const showsSaved = hasSaved && value === undefined;
  const url = value ? `data:image/jpeg;base64,${value.jpegBase64}` : showsSaved ? saved?.data : undefined;
  const hasPhoto = Boolean(value) || showsSaved;
  const hasFailed = showsSaved && saved?.isError && !saved.isFetching;

  const finishCropping = () => {
    setCropping(null);
    clearTempPhotos();
  };
  const pick = useMutation({ mutationFn: () => pickPhoto('camera', { hasAlbum: false }), onSuccess: setCropping, onError: clearTempPhotos });
  const crop = useMutation({
    mutationFn: ({ photo, area }: { photo: Photo; area: CropArea }) => cropPlacePhoto(photo, area),
    onSuccess: (photo) => {
      onChange(photo);
      finishCropping();
    },
  });
  const cancel = () => {
    if (crop.isPending) return;
    crop.reset();
    finishCropping();
  };
  const isBusy = disabled || pick.isPending;

  return (
    <View style={styles.field}>
      <Text style={styles.label}>장소 사진 (선택)</Text>
      {url ? (
        <Image accessibilityLabel="책과 함께 찍은 장소 사진" source={{ uri: url }} resizeMode="contain" style={styles.photo} />
      ) : (
        <View style={[styles.photo, styles.empty]}>
          <Text style={styles.hint}>{hasFailed ? '사진을 불러오지 못했어요' : hasPhoto ? '사진을 불러오는 중' : '책과 장소가 함께 나오게 찍어 주세요'}</Text>
        </View>
      )}
      <View style={styles.actions}>
        {hasFailed && <Button variant="plain" label="장소 사진 다시 불러오기" onPress={() => saved?.refetch()} />}
        <Button variant="plain" label={hasPhoto ? '장소 사진 다시 찍기' : '장소 사진 찍기'} disabled={isBusy} onPress={() => pick.mutate()} />
        {hasPhoto && <Button variant="plain" label="장소 사진 지우기" disabled={isBusy} onPress={() => onChange(hasSaved ? null : undefined)} />}
      </View>
      <ErrorMessage message={pick.error?.message ?? null} />
      <Text style={styles.hint}>모두가 보는 지도에 이 사진이 나와요. 다른 사람의 얼굴이나 집, 이름표가 나오지 않게 해 주세요.</Text>
      <PhotoCropperModal
        title="보여줄 부분만 남기기"
        hint="테두리를 끌어 다른 사람이나 개인정보를 잘라 내 주세요."
        photo={cropping}
        isSaving={crop.isPending}
        error={crop.error}
        onConfirm={(area) => cropping && crop.mutate({ photo: cropping, area })}
        onCancel={cancel}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  photo: { width: '100%', height: 220 },
  empty: { justifyContent: 'center', alignItems: 'center', padding: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.emptySlot, borderRadius: radius },
  // 버튼의 안쪽 여백만큼 당겨 글자를 왼쪽에 맞춘다.
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -12 },
  hint: { color: colors.inkMuted, fontSize: 14, lineHeight: 20 },
});
