import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Image, Modal, StyleSheet, Text, View } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { confirm } from '@/lib/confirm';
import { clearTempPhotos } from '@/lib/tempPhotos';
import { colors, radius } from '@/theme';

import type { CropArea } from './cropArea';
import type { LibraryEntry } from './entry';
import { PhotoCropper } from './PhotoCropper';
import { cropPhoto, type Photo, type PhotoSource, pickPhoto } from './photoPicker';
import { deletePhoto, type PhotoKind, photoTime, savePhoto } from './photoService';
import { usePhotoUrls } from './useLibraryBooks';

const NAMES: Record<PhotoKind, string> = { cover: '표지', spine: '책등' };

/** 표지와 책등을 찍어 두는 곳. 사진은 기록과 따로, 고르는 즉시 저장된다. */
export function PhotoSection({ entry }: { entry: LibraryEntry }) {
  const queryClient = useQueryClient();
  const [cropping, setCropping] = useState<{ kind: PhotoKind; photo: Photo } | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['library'] });

  const finishCropping = () => {
    setCropping(null);
    clearTempPhotos();
  };

  const pick = useMutation({
    mutationFn: async ({ kind, source }: { kind: PhotoKind; source: PhotoSource }) => {
      const photo = await pickPhoto(source);
      return photo && { kind, photo };
    },
    onSuccess: (picked) => setCropping(picked),
    onError: clearTempPhotos,
  });
  const save = useMutation({
    mutationFn: async ({ kind, photo, area }: { kind: PhotoKind; photo: Photo; area: CropArea }) => savePhoto(entry, kind, await cropPhoto(photo, area)),
    onSuccess: async () => {
      await refresh();
      finishCropping();
    },
  });
  const remove = useMutation({ mutationFn: (kind: PhotoKind) => deletePhoto(entry, kind), onSettled: refresh });
  const isBusy = pick.isPending || remove.isPending;

  const choose = (kind: PhotoKind, source: PhotoSource) => {
    remove.reset();
    pick.mutate({ kind, source });
  };
  const handleRemove = async (kind: PhotoKind) => {
    const isConfirmed = await confirm({ title: `${NAMES[kind]} 사진을 지울까요?`, message: '지운 사진은 되돌릴 수 없어요.', confirmLabel: '지우기' });
    if (!isConfirmed) return;
    pick.reset();
    remove.mutate(kind);
  };
  const closeCropper = () => {
    if (save.isPending) return;
    save.reset();
    finishCropping();
  };

  return (
    <View style={styles.section}>
      {(['cover', 'spine'] as const).map((kind) => (
        <PhotoSlot key={kind} entry={entry} kind={kind} disabled={isBusy} onChoose={(source) => choose(kind, source)} onRemove={() => handleRemove(kind)} />
      ))}
      <ErrorMessage message={(pick.error ?? remove.error)?.message ?? null} />
      <Text style={styles.hint}>책등 사진은 나만 볼 수 있어요. 표지 사진은 책을 장소에 공개했을 때만 다른 사람에게도 보여요.</Text>
      <Modal visible={cropping !== null} animationType="slide" onRequestClose={closeCropper}>
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          {cropping && (
            <PhotoCropper
              title={`${NAMES[cropping.kind]}만 남기기`}
              photo={cropping.photo}
              isSaving={save.isPending}
              error={save.error}
              onConfirm={(area) => save.mutate({ ...cropping, area })}
              onCancel={closeCropper}
            />
          )}
        </SafeAreaProvider>
      </Modal>
    </View>
  );
}

type SlotProps = { entry: LibraryEntry; kind: PhotoKind; disabled: boolean; onChoose: (source: PhotoSource) => void; onRemove: () => void };

function PhotoSlot({ entry, kind, disabled, onChoose, onRemove }: SlotProps) {
  const [result] = usePhotoUrls([entry], kind);
  const url = result?.data;
  const hasFailed = result?.isError && !result.isFetching;
  const name = `${NAMES[kind]} 사진`;
  const hasPhoto = photoTime(entry, kind) !== null;
  return (
    <View style={styles.slot}>
      {url ? (
        <Image accessibilityLabel={`내가 찍은 ${name}`} source={{ uri: url }} resizeMode="contain" style={styles.photo} />
      ) : (
        <View style={[styles.photo, styles.empty]}><Text style={styles.emptyText}>{hasFailed ? '불러오지 못했어요' : hasPhoto ? '불러오는 중' : `${name} 없음`}</Text></View>
      )}
      <View style={styles.actions}>
        {hasFailed && <Button variant="plain" label={`${name} 다시 불러오기`} onPress={() => result?.refetch()} />}
        <Button variant="plain" label={`${name} 찍기`} disabled={disabled} onPress={() => onChoose('camera')} />
        <Button variant="plain" label={`${name} 앨범에서 고르기`} disabled={disabled} onPress={() => onChoose('album')} />
        {hasPhoto && <Button variant="plain" label={`${name} 지우기`} disabled={disabled} onPress={onRemove} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  photo: { width: 96, height: 144 },
  empty: { justifyContent: 'center', alignItems: 'center', padding: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.emptySlot, borderRadius: radius },
  emptyText: { color: colors.inkMuted, fontSize: 13, textAlign: 'center' },
  actions: { flex: 1, alignItems: 'flex-start' },
  hint: { color: colors.inkMuted, fontSize: 14, lineHeight: 20 },
});
