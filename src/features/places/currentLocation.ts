import * as Location from 'expo-location';

import type { Coords } from './place';

const TIMEOUT_MS = 15_000;
/** 이보다 부정확하면 주변 500m를 찾는 일이 뜻이 없다. '대략적인 위치'만 허용했을 때 이렇게 된다. */
const MAX_ERROR_METERS = 1000;
const LAST_KNOWN = { maxAge: 5 * 60 * 1000, requiredAccuracy: 500 };

/** needsSettings면 앱에서 다시 물을 수 없어, 휴대폰 설정에서 바꿔야 한다. */
export class LocationError extends Error {
  constructor(message: string, readonly needsSettings = false) {
    super(message);
  }
}

/** 허용했거나 아직 물은 적이 없을 때만 참이다. 한 번 거절한 사람에게 화면을 열 때마다 묻지 않는다. */
export async function shouldLocateOnOpen(): Promise<boolean> {
  const { granted, status } = await Location.getForegroundPermissionsAsync();
  return granted || status === Location.PermissionStatus.UNDETERMINED;
}

/** 건물 안에서는 위치를 끝내 못 잡기도 하므로 기다리는 시간을 정해 둔다. */
async function locate(): Promise<Location.LocationObject | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), TIMEOUT_MS); });
  try {
    const current = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
    return await Promise.race([current, timeout]) ?? await Location.getLastKnownPositionAsync(LAST_KNOWN);
  } finally {
    clearTimeout(timer);
  }
}

export async function getCurrentCoords(): Promise<Coords> {
  const { granted, canAskAgain } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new LocationError('위치를 쓸 수 없어요. 이름으로 찾거나, 위치 사용을 허용해 주세요.', !canAskAgain);
  if (!(await Location.hasServicesEnabledAsync())) throw new LocationError('휴대폰의 위치 기능이 꺼져 있어요. 켜고 다시 시도하거나 이름으로 찾아보세요.');
  const position = await locate();
  if (!position) throw new LocationError('지금 위치를 찾지 못했어요. 잠시 후 다시 시도하거나 이름으로 찾아보세요.');
  const { latitude, longitude, accuracy } = position.coords;
  if ((accuracy ?? 0) > MAX_ERROR_METERS) throw new LocationError('위치가 정확하지 않아요. 설정에서 정확한 위치를 켜거나 이름으로 찾아보세요.', true);
  return { lat: latitude, lng: longitude };
}
