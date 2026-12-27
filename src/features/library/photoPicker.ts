import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { type CropArea, fitWithin, toPixels } from './cropArea';

export type PhotoSource = 'camera' | 'album';
export type Photo = { uri: string; width: number; height: number };

const WORKING_LENGTH = 2000;
const SAVED_LENGTH = 1200;
const COMPRESSION = 0.8;
const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
const OPEN_FAILED = '사진을 열지 못했어요. 다른 사진을 골라 주세요.';

async function launch(source: PhotoSource): Promise<ImagePicker.ImagePickerResult> {
  if (source === 'album') return ImagePicker.launchImageLibraryAsync(OPTIONS);
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) throw new Error('카메라를 쓸 수 없어요. 휴대폰 설정에서 카메라를 허용하거나 앨범에서 골라 주세요.');
  return ImagePicker.launchCameraAsync(OPTIONS);
}

/** 사진을 고르고, 눕지 않게 세워서 돌려준다. 고르지 않고 닫으면 null. */
export async function pickPhoto(source: PhotoSource): Promise<Photo | null> {
  const { assets } = await launch(source);
  const asset = assets?.[0];
  if (!asset) return null;
  try {
    // 큰 사진을 통째로 열면 메모리가 부족해질 수 있어, 읽을 때부터 줄인다.
    const image = await ImageManipulator.manipulate(asset.uri, { maxWidth: WORKING_LENGTH, maxHeight: WORKING_LENGTH }).renderAsync();
    const { uri, width, height } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 1 });
    return { uri, width, height };
  } catch {
    throw new Error(OPEN_FAILED);
  }
}

/** 고른 부분만 새 JPEG(base64)로 만든다. 새로 그리므로 원본에 적힌 촬영 위치와 시각은 따라가지 않는다. */
export async function cropPhoto({ uri, width, height }: Photo, area: CropArea): Promise<string> {
  const crop = toPixels(area, { width, height });
  const image = await ImageManipulator.manipulate(uri).crop(crop).resize(fitWithin(crop, SAVED_LENGTH)).renderAsync();
  const { base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: COMPRESSION, base64: true });
  if (!base64) throw new Error(OPEN_FAILED);
  return base64;
}
