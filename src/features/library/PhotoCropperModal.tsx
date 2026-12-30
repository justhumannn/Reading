import { Modal } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { PhotoCropper, type PhotoCropperProps } from './PhotoCropper';
import type { Photo } from './photoPicker';

type Props = Omit<PhotoCropperProps, 'photo'> & { /** 자를 사진. null이면 닫혀 있다. */ photo: Photo | null };

export function PhotoCropperModal({ photo, ...props }: Props) {
  return (
    <Modal visible={photo !== null} animationType="slide" onRequestClose={props.onCancel}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        {photo && <PhotoCropper photo={photo} {...props} />}
      </SafeAreaProvider>
    </Modal>
  );
}
