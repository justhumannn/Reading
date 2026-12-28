import { Directory } from 'expo-file-system';
import { Platform } from 'react-native';

import { clearTempPhotos } from './tempPhotos';

const mockRemove = jest.fn();
let mockExists = true;
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  Directory: jest.fn().mockImplementation((_parent: string, name: string) => ({ get exists() { return mockExists; }, delete: () => mockRemove(name) })),
}));

beforeEach(() => {
  mockRemove.mockReset();
  jest.mocked(Directory).mockClear();
  mockExists = true;
});
afterEach(() => jest.restoreAllMocks());

test('고르고 다듬으며 생긴 사진의 사본을 지운다', () => {
  clearTempPhotos();
  expect(mockRemove.mock.calls).toEqual([['ImagePicker'], ['ImageManipulator']]);
});

test('사본이 없으면 아무 일도 없다', () => {
  mockExists = false;
  clearTempPhotos();
  expect(mockRemove).not.toHaveBeenCalled();
});

test('한 곳을 지우지 못해도 나머지를 지우고 앱을 멈추지 않는다', () => {
  mockRemove.mockImplementationOnce(() => { throw new Error('busy'); });
  expect(clearTempPhotos).not.toThrow();
  expect(mockRemove).toHaveBeenCalledTimes(2);
});

test('웹에는 휴대폰 파일이 없다', () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  clearTempPhotos();
  expect(Directory).not.toHaveBeenCalled();
});
