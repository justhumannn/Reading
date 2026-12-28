import { Directory, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/** expo-image-picker와 expo-image-manipulator가 사진의 사본을 두는 곳. */
const FOLDERS = ['ImagePicker', 'ImageManipulator'];

/** 고르고 다듬는 동안 휴대폰에 생긴 사진의 사본을 지운다. 원본에는 촬영 위치가 적혀 있을 수 있어 남겨 두지 않는다. */
export function clearTempPhotos(): void {
  if (Platform.OS === 'web') return;
  for (const folder of FOLDERS) {
    try {
      const directory = new Directory(Paths.cache, folder);
      if (directory.exists) directory.delete();
    } catch {
      // 다른 일이 파일을 쓰는 중이면 실패할 수 있다. 앱을 켤 때마다 다시 지우므로 사용자에게 알리지 않는다.
    }
  }
}
