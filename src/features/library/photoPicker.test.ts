import { ImageManipulator } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { FULL_AREA } from './cropArea';
import { cropPhoto, cropPlacePhoto, pickPhoto } from './photoPicker';

jest.mock('expo-image-picker', () => ({ requestCameraPermissionsAsync: jest.fn(), launchCameraAsync: jest.fn(), launchImageLibraryAsync: jest.fn() }));
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: { manipulate: jest.fn() }, SaveFormat: { JPEG: 'jpeg' } }));

const saveAsync = jest.fn();
const context = { crop: jest.fn(), resize: jest.fn(), renderAsync: jest.fn(), release: jest.fn() };
const image = (width: number, height: number) => ({ width, height, saveAsync, release: jest.fn() });
const picked = { canceled: false, assets: [{ uri: 'file:///raw.jpg' }] };

beforeEach(() => {
  jest.clearAllMocks();
  context.crop.mockReturnValue(context);
  context.resize.mockReturnValue(context);
  context.renderAsync.mockResolvedValue(image(3000, 4000));
  jest.mocked(ImageManipulator.manipulate).mockReturnValue(context as never);
  saveAsync.mockResolvedValue({ uri: 'file:///upright.jpg', width: 1500, height: 2000, base64: 'anBlZw==' });
  jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValue({ granted: true } as never);
  jest.mocked(ImagePicker.launchCameraAsync).mockResolvedValue(picked as never);
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue(picked as never);
});

test('고른 사진을 바로 세우고 다루기 좋은 크기로 줄인다', async () => {
  expect(await pickPhoto('album')).toEqual({ uri: 'file:///upright.jpg', width: 1500, height: 2000 });
  expect(ImageManipulator.manipulate).toHaveBeenCalledWith('file:///raw.jpg', { maxWidth: 2000, maxHeight: 2000 });
  expect(ImagePicker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
});

test('고르지 않고 닫으면 아무 일도 없다', async () => {
  jest.mocked(ImagePicker.launchCameraAsync).mockResolvedValue({ canceled: true, assets: null });
  expect(await pickPhoto('camera')).toBeNull();
});

test('카메라를 허용하지 않으면 다른 방법을 알려준다', async () => {
  jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValue({ granted: false } as never);
  await expect(pickPhoto('camera')).rejects.toThrow(/앨범에서/);
  await expect(pickPhoto('camera', { hasAlbum: false })).rejects.toThrow(/카메라를 허용해 주세요/);
  expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
});

test('읽을 수 없는 사진이면 알려준다', async () => {
  context.renderAsync.mockRejectedValue(new Error('decode'));
  await expect(pickPhoto('album')).rejects.toThrow(/사진을 열지 못했어요/);
});

test('고른 부분만 새 JPEG로 만들어, 원본에 적힌 위치 정보가 남지 않게 한다', async () => {
  const area = { ...FULL_AREA, left: 0.5 };
  expect(await cropPhoto({ uri: 'file:///upright.jpg', width: 1500, height: 2000 }, area)).toBe('anBlZw==');
  expect(context.crop).toHaveBeenCalledWith({ originX: 750, originY: 0, width: 750, height: 2000 });
  expect(context.resize).toHaveBeenCalledWith({ width: 450, height: 1200 });
  expect(saveAsync).toHaveBeenCalledWith({ format: 'jpeg', compress: expect.any(Number), base64: true });
});

test('장소 사진은 크게 볼 것과 핀에 넣을 작은 것을 함께 만든다', async () => {
  saveAsync.mockResolvedValueOnce({ base64: 'YmlnCg==' }).mockResolvedValueOnce({ base64: 'c21hbGw=' });
  expect(await cropPlacePhoto({ uri: 'file:///upright.jpg', width: 1500, height: 2000 }, FULL_AREA)).toEqual({ jpegBase64: 'YmlnCg==', thumbBase64: 'c21hbGw=' });
  expect(context.resize.mock.calls).toEqual([[{ width: 900, height: 1200 }], [{ width: 180, height: 240 }]]);
});
