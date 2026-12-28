import * as Location from 'expo-location';

import { getCurrentCoords, shouldLocateOnOpen } from './currentLocation';

jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  PermissionStatus: { UNDETERMINED: 'undetermined' },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
}));

const position = (accuracy: number) => ({ coords: { latitude: 37.5, longitude: 127, accuracy } }) as never;
const allow = (granted: boolean, canAskAgain = true) => jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ granted, canAskAgain } as never);

beforeEach(() => {
  jest.resetAllMocks();
  allow(true);
  jest.mocked(Location.hasServicesEnabledAsync).mockResolvedValue(true);
  jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue(position(20));
  jest.mocked(Location.getLastKnownPositionAsync).mockResolvedValue(null);
});
afterEach(() => { jest.useRealTimers(); });

test('허용하면 지금 위치를 돌려준다', async () => {
  expect(await getCurrentCoords()).toEqual({ lat: 37.5, lng: 127 });
});

test.each([
  ['허용했으면', { granted: true, status: 'granted' }, true],
  ['아직 물은 적이 없으면', { granted: false, status: 'undetermined' }, true],
  ['거절했으면', { granted: false, status: 'denied' }, false],
])('화면을 열 때 위치를 찾을지 정한다: %s', async (_, permission, expected) => {
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(permission as never);
  expect(await shouldLocateOnOpen()).toBe(expected);
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
});

test('거절하면 위치를 허용해 달라고 안내하고, 다시 물을 수 없으면 설정이 필요하다고 알린다', async () => {
  allow(false);
  await expect(getCurrentCoords()).rejects.toMatchObject({ message: expect.stringContaining('허용해 주세요'), needsSettings: false });
  allow(false, false);
  await expect(getCurrentCoords()).rejects.toMatchObject({ needsSettings: true });
  expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
});

test('휴대폰의 위치 기능이 꺼져 있으면 알린다', async () => {
  jest.mocked(Location.hasServicesEnabledAsync).mockResolvedValue(false);
  await expect(getCurrentCoords()).rejects.toThrow('꺼져 있어요');
});

test('대략적인 위치만 허용하면 엉뚱한 주변을 보여주지 않는다', async () => {
  jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue(position(3000));
  await expect(getCurrentCoords()).rejects.toMatchObject({ message: expect.stringContaining('정확하지'), needsSettings: true });
});

test('위치를 못 잡으면 조금 전 위치를 쓰고, 그것도 없으면 알린다', async () => {
  jest.mocked(Location.getCurrentPositionAsync).mockRejectedValue(new Error('no fix'));
  await expect(getCurrentCoords()).rejects.toThrow('찾지 못했어요');
  jest.mocked(Location.getLastKnownPositionAsync).mockResolvedValue(position(100));
  expect(await getCurrentCoords()).toEqual({ lat: 37.5, lng: 127 });
});

test('위치를 끝없이 기다리지 않는다', async () => {
  jest.useFakeTimers();
  jest.mocked(Location.getCurrentPositionAsync).mockReturnValue(new Promise(() => {}));
  const result = expect(getCurrentCoords()).rejects.toThrow('찾지 못했어요');
  await jest.advanceTimersByTimeAsync(15_000);
  await result;
});
