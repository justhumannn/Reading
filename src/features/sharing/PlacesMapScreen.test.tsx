import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { fetchConsents } from '@/features/account/accountService';
import { DOCUMENT_VERSIONS } from '@/features/legal/documents';
import { getCurrentCoords, LocationError, shouldLocateOnOpen } from '@/features/places/currentLocation';

import { PlacesMapScreen } from './PlacesMapScreen';
import { countBlocked, fetchPinPhoto, fetchSharedPlaces, unblockAll } from './sharingService';
import { makeSharedPlace } from './testSharing';

const mockInject = jest.fn();
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-webview', () => {
  const { useImperativeHandle } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return { WebView: ({ ref, ...props }: { ref: unknown }) => { useImperativeHandle(ref, () => ({ injectJavaScript: mockInject })); return <View {...props} />; } };
});
jest.mock('expo-location', () => ({}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/account/accountService', () => ({ ...jest.requireActual('@/features/account/accountService'), fetchConsents: jest.fn(), giveConsent: jest.fn(), recordLocationUse: jest.fn() }));
jest.mock('@/features/places/currentLocation', () => ({ ...jest.requireActual('@/features/places/currentLocation'), getCurrentCoords: jest.fn(), shouldLocateOnOpen: jest.fn() }));
jest.mock('./sharingService', () => ({ fetchSharedPlaces: jest.fn(), fetchPinPhoto: jest.fn(), countBlocked: jest.fn(), unblockAll: jest.fn() }));

const onOpenPlace = jest.fn();
const SEOUL = { type: 'viewed', south: 37.4, west: 126.9, north: 37.6, east: 127.1 };
const send = (message: object) => fireEvent(screen.getByTestId('map-frame'), 'message', { nativeEvent: { data: JSON.stringify(message) } });
const press = async (name: string | RegExp) => userEvent.press(await screen.findByRole('button', { name }));

async function renderMap() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { gcTime: 0 } } });
  await render(<QueryClientProvider client={client}><PlacesMapScreen onOpenPlace={onOpenPlace} /></QueryClientProvider>);
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY = 'mapkey1';
  jest.resetAllMocks();
  jest.mocked(shouldLocateOnOpen).mockResolvedValue(false);
  jest.mocked(fetchConsents).mockResolvedValue({ location: DOCUMENT_VERSIONS.location });
  jest.mocked(getCurrentCoords).mockResolvedValue({ lat: 37.5, lng: 127 });
  jest.mocked(fetchSharedPlaces).mockResolvedValue([makeSharedPlace()]);
  jest.mocked(countBlocked).mockResolvedValue(0);
});

test('지도에 보이는 범위의 장소를 핀과 목록으로 보여준다', async () => {
  await renderMap();
  expect(fetchSharedPlaces).not.toHaveBeenCalled();
  await send(SEOUL);
  await press('모의커피 한바다점, 책 2권, 카페, 모의특별시 모의로 1');
  expect(fetchSharedPlaces).toHaveBeenCalledWith({ south: 37.4, west: 126.9, north: 37.6, east: 127.1 });
  expect(onOpenPlace).toHaveBeenCalledWith('place-1');
  expect(screen.getByText('이 지도 안에 책이 놓인 곳 1곳')).toBeOnTheScreen();
  await waitFor(() => expect(mockInject).toHaveBeenLastCalledWith(expect.stringMatching(/^receive\(".*place-1.*"\);true;$/)));
  expect(mockInject.mock.calls.join()).not.toContain('모의커피');
});

test('핀을 누르면 그 장소를 연다', async () => {
  await renderMap();
  await send(SEOUL);
  await send({ type: 'picked', id: 'place-9' });
  expect(onOpenPlace).toHaveBeenCalledWith('place-9');
});

test('지도를 움직이는 동안에도 전의 장소를 지우지 않는다', async () => {
  await renderMap();
  await send(SEOUL);
  await screen.findByText('모의커피 한바다점');
  jest.mocked(fetchSharedPlaces).mockReturnValue(new Promise(() => undefined));
  await send({ ...SEOUL, north: 37.7 });
  expect(screen.getByText('모의커피 한바다점')).toBeOnTheScreen();
});

test('책이 놓인 곳이 없거나 너무 많으면 알려준다', async () => {
  jest.mocked(fetchSharedPlaces).mockResolvedValue([]);
  await renderMap();
  await send(SEOUL);
  expect(await screen.findByText(/아직 책이 놓인 곳이 없어요/)).toBeOnTheScreen();
  jest.mocked(fetchSharedPlaces).mockResolvedValue(Array.from({ length: 100 }, (_, n) => makeSharedPlace({ id: `p${n}` })));
  await send({ ...SEOUL, north: 37.7 });
  expect(await screen.findByText('책이 많은 곳부터 100곳')).toBeOnTheScreen();
});

test('지도를 열지 못하면 내 둘레의 장소를 목록으로 보여주고, 다시 열 수 있다', async () => {
  jest.mocked(shouldLocateOnOpen).mockResolvedValue(true);
  await renderMap();
  await waitFor(() => expect(screen.getByTestId('map-frame').props.source.html).toContain('"lat":37.5'));
  await send({ type: 'failed' });
  expect(await screen.findByText('모의커피 한바다점')).toBeOnTheScreen();
  expect(fetchSharedPlaces).toHaveBeenCalledWith({ south: 37.48, west: 126.975, north: 37.52, east: 127.025 });
  await press('지도 다시 불러오기');
  expect(screen.getByTestId('map-frame')).toBeOnTheScreen();
});

test('지도 키가 없어도 목록은 볼 수 있다', async () => {
  process.env.EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY = '';
  await renderMap();
  expect(await screen.findByText(/카카오맵 키가 없어요/)).toBeOnTheScreen();
  expect(await screen.findByText('모의커피 한바다점')).toBeOnTheScreen();
});

test('내 위치를 찾지 못한 까닭을 알려준다', async () => {
  jest.mocked(getCurrentCoords).mockRejectedValue(new LocationError('위치를 쓸 수 없어요.'));
  await renderMap();
  await press('내 주변 보기');
  expect(await screen.findByText('위치를 쓸 수 없어요.')).toBeOnTheScreen();
});

test('불러오지 못하면 다시 시도할 수 있다', async () => {
  jest.mocked(fetchSharedPlaces).mockRejectedValueOnce(new Error('offline'));
  await renderMap();
  await send(SEOUL);
  await press('다시 시도');
  expect(await screen.findByText('모의커피 한바다점')).toBeOnTheScreen();
});

test('차단한 사람이 있으면 한꺼번에 풀 수 있다', async () => {
  jest.mocked(countBlocked).mockResolvedValue(2);
  await renderMap();
  expect(await screen.findByText('2명의 책을 보지 않고 있어요.')).toBeOnTheScreen();
  jest.mocked(countBlocked).mockResolvedValue(0);
  await press('모두 다시 보기');
  expect(unblockAll).toHaveBeenCalled();
  await waitFor(() => expect(screen.queryByText(/보지 않고 있어요/)).toBeNull());
});

test('사진이 있는 장소는 책이 많은 곳부터 서른 곳까지 핀에 사진을 띄우고, 받지 못하면 권수만 보인다', async () => {
  const places = Array.from({ length: 32 }, (_, n) => makeSharedPlace({ id: `p${n}`, photoEntryId: n === 0 ? null : `entry-${n}` }));
  jest.mocked(fetchSharedPlaces).mockResolvedValue(places);
  jest.mocked(fetchPinPhoto).mockImplementation(async (entryId) => {
    if (entryId === 'entry-2') throw new Error('offline');
    return `data:image/jpeg;base64,${entryId}`;
  });
  await renderMap();
  await send(SEOUL);
  await waitFor(() => expect(mockInject.mock.lastCall![0]).toContain('entry-30'));
  const pins = JSON.parse(JSON.parse(/^receive\((.*)\);true;$/.exec(mockInject.mock.lastCall![0])![1]!)) as { id: string; photo?: string }[];
  expect(pins).toHaveLength(32);
  expect(pins.filter(({ photo }) => !photo).map(({ id }) => id)).toEqual(['p0', 'p2', 'p31']);
});
