import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { ConsentWithdrawnError, fetchConsents, giveConsent, recordLocationUse } from '@/features/account/accountService';
import { DOCUMENT_VERSIONS } from '@/features/legal/documents';
import { confirm } from '@/lib/confirm';

import { getCurrentCoords, shouldLocateOnOpen, LocationError } from './currentLocation';
import { PlacePicker } from './PlacePicker';
import { createPlace, fetchNearbyPlaces, fetchRecentPlaces, searchPlaces } from './placeService';
import { makePlace } from './testPlaces';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));
jest.mock('@/lib/confirm', () => ({ confirm: jest.fn() }));
jest.mock('expo-location', () => ({}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/account/accountService', () => ({ ...jest.requireActual('@/features/account/accountService'), fetchConsents: jest.fn(), giveConsent: jest.fn(), recordLocationUse: jest.fn() }));
jest.mock('./currentLocation', () => ({ ...jest.requireActual('./currentLocation'), getCurrentCoords: jest.fn(), shouldLocateOnOpen: jest.fn() }));
jest.mock('./placeService', () => ({
  ...jest.requireActual('./placeService'), createPlace: jest.fn(), fetchNearbyPlaces: jest.fn(), fetchRecentPlaces: jest.fn(), searchPlaces: jest.fn(),
}));

const HERE = { lat: 37.5, lng: 127 };
const props = { onSelect: jest.fn(), onCancel: jest.fn() };
const press = async (name: string | RegExp) => userEvent.press(await screen.findByRole('button', { name }));
const sendFromMap = (message: object) => fireEvent(screen.getByTestId('map-frame'), 'message', { nativeEvent: { data: JSON.stringify(message) } });
const moveMap = (lat: number, level: number) => sendFromMap({ type: 'moved', lat, lng: 127, level });
const mapHtml = () => screen.getByTestId('map-frame').props.source.html as string;

async function renderPicker() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 }, mutations: { gcTime: 0 } } });
  await render(<QueryClientProvider client={client}><PlacePicker {...props} /></QueryClientProvider>);
}
async function search(text: string) {
  await fireEvent.changeText(screen.getByLabelText('장소 이름이나 주소'), text);
  await press('찾기');
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY = 'mapkey1';
  jest.resetAllMocks();
  jest.mocked(shouldLocateOnOpen).mockResolvedValue(false);
  jest.mocked(fetchConsents).mockResolvedValue({ location: DOCUMENT_VERSIONS.location });
  jest.mocked(getCurrentCoords).mockResolvedValue(HERE);
  jest.mocked(fetchRecentPlaces).mockResolvedValue([]);
  jest.mocked(fetchNearbyPlaces).mockResolvedValue([makePlace({ name: '가까운 책방', category: '서점', distanceM: 40 })]);
  jest.mocked(searchPlaces).mockResolvedValue([makePlace()]);
});

describe('고르기', () => {
  test('위치를 거절한 적이 있으면 묻지 않고, 전에 고른 장소를 보여준다', async () => {
    jest.mocked(fetchRecentPlaces).mockResolvedValue([makePlace({ name: '단골 카페' })]);
    await renderPicker();
    await press(/단골 카페/);
    expect(props.onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: '단골 카페' }));
    expect(screen.getByText('전에 고른 장소')).toBeOnTheScreen();
    expect(screen.getByText(/직접 만들 때만 저장해요/)).toBeOnTheScreen();
    expect(getCurrentCoords).not.toHaveBeenCalled();
  });

  test('단추를 누르면 지금 있는 곳에서 가까운 장소를 보여준다', async () => {
    await renderPicker();
    await press('내 주변 장소 다시 찾기');
    await press('가까운 책방, 40m, 서점, 모의특별시 모의로 1');
    expect(fetchNearbyPlaces).toHaveBeenCalledWith(HERE);
    expect(props.onSelect).toHaveBeenCalled();
  });

  test('열자마자 GPS로 가까운 장소를 보여주고, 전에 고른 장소도 겹치지 않게 보여준다', async () => {
    jest.mocked(shouldLocateOnOpen).mockResolvedValue(true);
    jest.mocked(fetchNearbyPlaces).mockResolvedValue([makePlace({ id: 'near', name: '가까운 책방' })]);
    jest.mocked(fetchRecentPlaces).mockResolvedValue([makePlace({ id: 'near', name: '가까운 책방' }), makePlace({ id: 'old', name: '단골 카페' })]);
    await renderPicker();
    await waitFor(() => expect(screen.getAllByRole('button', { name: /책방|카페/ }).map((row) => row.props.accessibilityLabel)).toEqual([expect.stringMatching(/^가까운 책방/), expect.stringMatching(/^단골 카페/)]));
    expect(getCurrentCoords).toHaveBeenCalledTimes(1);
  });

  test('가까운 장소가 늦게 와도 전에 고른 장소의 줄은 새로 그리지 않는다', async () => {
    let finish: (places: ReturnType<typeof makePlace>[]) => void = () => undefined;
    jest.mocked(shouldLocateOnOpen).mockResolvedValue(true);
    jest.mocked(fetchNearbyPlaces).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    jest.mocked(fetchRecentPlaces).mockResolvedValue([makePlace({ id: 'old', name: '단골 카페' })]);
    await renderPicker();
    const row = await screen.findByRole('button', { name: /단골 카페/ });
    await waitFor(() => expect(fetchNearbyPlaces).toHaveBeenCalled());
    await act(async () => finish([makePlace({ id: 'near', name: '가까운 책방' })]));
    await screen.findByRole('button', { name: /가까운 책방/ });
    expect(row).toBeOnTheScreen();
  });

  test('이름으로 찾는다', async () => {
    await renderPicker();
    await search(' 모의커피 ');
    await press(/모의커피 한바다점/);
    expect(searchPlaces).toHaveBeenCalledWith('모의커피', null);
    expect(props.onSelect).toHaveBeenCalledWith(makePlace());
  });

  test('찾은 결과를 보다가 주변 찾기로 돌아갈 수 있다', async () => {
    await renderPicker();
    await search('모의커피');
    await screen.findByText('찾은 장소');
    await press('내 주변 장소 다시 찾기');
    expect(await screen.findByText('가까운 장소')).toBeOnTheScreen();
    expect(screen.getByLabelText('장소 이름이나 주소')).toHaveDisplayValue('');
  });

  test('위치를 못 쓰면 까닭을 알리고, 필요하면 설정을 열어 준다', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    jest.mocked(getCurrentCoords).mockRejectedValue(new LocationError('위치를 쓸 수 없어요.', true));
    await renderPicker();
    await press('내 주변 장소 다시 찾기');
    expect(await screen.findByRole('alert')).toHaveTextContent('위치를 쓸 수 없어요.');
    await press('휴대폰 설정 열기');
    expect(openSettings).toHaveBeenCalled();
  });

  test('불러오지 못하면 다시 시도할 수 있고, 없으면 없다고 알린다', async () => {
    jest.mocked(searchPlaces).mockRejectedValueOnce(new Error('장소를 불러오지 못했어요.')).mockResolvedValue([]);
    await renderPicker();
    await search('없는곳');
    expect(await screen.findByRole('alert')).toHaveTextContent('장소를 불러오지 못했어요.');
    await press('다시 시도');
    expect(await screen.findByText('‘없는곳’에 맞는 장소가 없어요.')).toBeOnTheScreen();
  });

  test('전에 고른 장소를 못 불러온 오류는 이름으로 찾은 결과에 남지 않는다', async () => {
    jest.mocked(fetchRecentPlaces).mockRejectedValue(new Error('장소를 불러오지 못했어요.'));
    await renderPicker();
    expect(await screen.findByRole('alert')).toHaveTextContent('장소를 불러오지 못했어요.');
    await search('모의커피');
    expect(await screen.findByText('모의커피 한바다점')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('고르지 않고 닫을 수 있다', async () => {
    await renderPicker();
    await press('닫기');
    expect(props.onCancel).toHaveBeenCalled();
  });
});

test('다시 찾다가 실패해도 보던 주변 목록을 지킨다', async () => {
  jest.mocked(getCurrentCoords).mockResolvedValueOnce(HERE).mockRejectedValue(new LocationError('지금 위치를 찾지 못했어요.'));
  await renderPicker();
  await press('내 주변 장소 다시 찾기');
  await screen.findByText('가까운 책방');
  await press('내 주변 장소 다시 찾기');
  expect(await screen.findByRole('alert')).toHaveTextContent('지금 위치를 찾지 못했어요.');
  expect(screen.getByText('가까운 책방')).toBeOnTheScreen();
});

describe('내 위치로 정하기', () => {
  test('이름을 짓지 않아도 GPS로 찾은 자리에 바로 정한다', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 28), doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
    jest.mocked(shouldLocateOnOpen).mockResolvedValue(true);
    jest.mocked(createPlace).mockResolvedValue(makePlace());
    await renderPicker();
    await screen.findByText('가까운 책방');
    await press('지금 내 위치로 정하기');
    expect(mapHtml()).toContain('"lat":37.5,"lng":127');
    await press('여기로 정하기');
    expect(createPlace).toHaveBeenCalledWith('내 위치 (12월 28일)', HERE);
    expect(getCurrentCoords).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  test('아직 위치를 모르면 찾을 때까지 기다렸다가 그 자리에서 지도를 연다', async () => {
    let finish = (_: typeof HERE) => {};
    jest.mocked(getCurrentCoords).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    await renderPicker();
    await press('지금 내 위치로 정하기');
    expect(await screen.findByText('지금 위치를 찾는 중이에요.')).toBeOnTheScreen();
    expect(screen.queryByTestId('map-frame')).toBeNull();
    await act(async () => finish(HERE));
    expect(mapHtml()).toContain('"lat":37.5,"lng":127');
  });

  test('위치를 다시 찾는 동안에는 핀을 옮기거나 저장하지 못한다', async () => {
    let finish = (_: typeof HERE) => {};
    jest.mocked(shouldLocateOnOpen).mockResolvedValue(true);
    await renderPicker();
    await screen.findByText('가까운 책방');
    await press('지금 내 위치로 정하기');
    jest.mocked(getCurrentCoords).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    await press('지금 있는 곳으로 옮기기');
    expect(screen.getByRole('button', { name: '여기로 정하기' })).toBeDisabled();
    expect(screen.getByTestId('map-area')).toHaveStyle({ pointerEvents: 'none' });
    await act(async () => finish({ lat: 35.2, lng: 128 }));
    expect(screen.getByRole('button', { name: '여기로 정하기' })).toBeEnabled();
    expect(mapHtml()).toContain('"lat":35.2,"lng":128');
  });

  test('지도를 열지 못해도 내 위치로 정할 수 있고, 지도를 다시 불러올 수 있다', async () => {
    jest.mocked(shouldLocateOnOpen).mockResolvedValue(true);
    jest.mocked(createPlace).mockResolvedValue(makePlace());
    await renderPicker();
    await screen.findByText('가까운 책방');
    await press('지금 내 위치로 정하기');
    await moveMap(35.1, 3);
    await sendFromMap({ type: 'failed' });
    expect(screen.getByText(/지도를 불러오지 못했어요/)).toBeOnTheScreen();
    await press('여기로 정하기');
    expect(createPlace).toHaveBeenCalledWith(expect.any(String), HERE);
    await press('지도 다시 불러오기');
    expect(screen.getByTestId('map-frame')).toBeOnTheScreen();
  });

  test('지도 키가 없으면 알린다', async () => {
    delete process.env.EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY;
    await renderPicker();
    await press('찾는 곳이 없으면 직접 만들기');
    expect(screen.getByText(/카카오맵 키가 없어요/)).toBeOnTheScreen();
  });

  test.each(['error', 'contentProcessDidTerminate', 'renderProcessGone'])('지도 화면이 죽으면(%s) 알린다', async (event) => {
    await renderPicker();
    await press('찾는 곳이 없으면 직접 만들기');
    await fireEvent(screen.getByTestId('map-frame'), event);
    expect(screen.getByText(/지도를 불러오지 못했어요/)).toBeOnTheScreen();
  });

  test('지도 안에서 다른 페이지로 넘어가지 않는다', async () => {
    await renderPicker();
    await press('찾는 곳이 없으면 직접 만들기');
    const { source, onShouldStartLoadWithRequest: canOpen } = screen.getByTestId('map-frame').props;
    expect([source.baseUrl, 'https://map.kakao.com/'].map((url) => canOpen({ url }))).toEqual([true, false]);
  });
});

describe('직접 만들기', () => {
  const openNew = async () => {
    await renderPicker();
    await search('우리 집');
    await press('찾는 곳이 없으면 직접 만들기');
  };

  test('찾던 이름을 이어 쓰고, 지도를 움직인 자리에 만든다', async () => {
    const created = makePlace({ source: 'user', name: '우리 집' });
    jest.mocked(createPlace).mockResolvedValue(created);
    await openNew();
    await moveMap(35.1, 3);
    await press('여기로 정하기');
    expect(createPlace).toHaveBeenCalledWith('우리 집', { lat: 35.1, lng: 127 });
    await waitFor(() => expect(props.onSelect).toHaveBeenCalledWith(created));
  });

  test('지도가 너무 넓으면 더 확대해 달라고 한다', async () => {
    await openNew();
    await moveMap(35.1, 13);
    await press('여기로 정하기');
    expect(await screen.findByRole('alert')).toHaveTextContent(/더 확대하거나/);
    expect(createPlace).not.toHaveBeenCalled();
    await moveMap(35.1, 3);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('너무 넓다는 안내는 지금 있는 곳을 찾으면 사라진다', async () => {
    await openNew();
    await moveMap(35.1, 13);
    await press('여기로 정하기');
    await screen.findByRole('alert');
    await press('지금 있는 곳으로 옮기기');
    await waitFor(() => expect(mapHtml()).toContain('"lat":37.5,"lng":127'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('지금 있는 곳으로 핀을 옮긴다', async () => {
    jest.mocked(createPlace).mockResolvedValue(makePlace());
    await openNew();
    await moveMap(35.1, 3);
    await press('지금 있는 곳으로 옮기기');
    await waitFor(() => expect(mapHtml()).toContain('"lat":37.5,"lng":127'));
    await press('여기로 정하기');
    expect(createPlace).toHaveBeenCalledWith('우리 집', HERE);
  });

  test('지금 위치를 못 찾아도 맞춰 둔 핀은 그대로다', async () => {
    jest.mocked(createPlace).mockResolvedValue(makePlace());
    jest.mocked(getCurrentCoords).mockRejectedValue(new LocationError('지금 위치를 찾지 못했어요.'));
    await openNew();
    await moveMap(35.1, 3);
    await press('지금 있는 곳으로 옮기기');
    expect(await screen.findByRole('alert')).toHaveTextContent('지금 위치를 찾지 못했어요.');
    await press('여기로 정하기');
    expect(createPlace).toHaveBeenCalledWith('우리 집', { lat: 35.1, lng: 127 });
  });

  test('목록에서 찾은 위치에서 지도를 연다', async () => {
    jest.mocked(shouldLocateOnOpen).mockResolvedValue(true);
    jest.mocked(createPlace).mockResolvedValue(makePlace());
    await renderPicker();
    await screen.findByText('가까운 책방');
    await press('찾는 곳이 없으면 직접 만들기');
    await fireEvent.changeText(screen.getByLabelText('장소 이름'), '벤치');
    await press('여기로 정하기');
    expect(createPlace).toHaveBeenCalledWith('벤치', HERE);
  });

  test('Android의 뒤로 가기는 목록으로, 목록에서는 기록으로 돌아간다', async () => {
    await openNew();
    await fireEvent(screen.getByText('장소 만들기'), 'requestClose');
    expect(await screen.findByText('어디에서 읽었나요?')).toBeOnTheScreen();
    expect(props.onCancel).not.toHaveBeenCalled();
    await fireEvent(screen.getByText('어디에서 읽었나요?'), 'requestClose');
    expect(props.onCancel).toHaveBeenCalled();
  });

  test('만들지 않고 돌아갈 수 있다', async () => {
    await openNew();
    await press('돌아가기');
    expect(await screen.findByText('어디에서 읽었나요?')).toBeOnTheScreen();
  });
});

describe('위치 이용 동의', () => {
  beforeEach(() => {
    jest.mocked(shouldLocateOnOpen).mockResolvedValue(true);
    jest.mocked(fetchConsents).mockResolvedValue({});
  });

  test('동의하지 않았으면 화면을 열어도 위치를 쓰거나 묻지 않는다', async () => {
    await renderPicker();
    expect(await screen.findByRole('button', { name: '내 주변 장소 다시 찾기' })).toBeEnabled();
    expect(confirm).not.toHaveBeenCalled();
    expect(getCurrentCoords).not.toHaveBeenCalled();
  });

  test('단추를 눌러 동의하면 동의를 저장한 뒤 위치를 쓰고, 쓴 사실을 남긴다', async () => {
    jest.mocked(confirm).mockResolvedValue(true);
    await renderPicker();
    await press('내 주변 장소 다시 찾기');
    expect(await screen.findByRole('button', { name: /가까운 책방/ })).toBeOnTheScreen();
    expect(giveConsent).toHaveBeenCalledWith('location', DOCUMENT_VERSIONS.location);
    expect(recordLocationUse).toHaveBeenCalledWith('nearby');
  });

  test('동의하지 않으면 위치를 쓰지 않고 까닭을 알린다', async () => {
    jest.mocked(confirm).mockResolvedValue(false);
    await renderPicker();
    await press('내 주변 장소 다시 찾기');
    expect(await screen.findByRole('alert')).toHaveTextContent(/동의해야 지금 위치를 쓸 수 있어요/);
    expect(getCurrentCoords).not.toHaveBeenCalled();
    expect(giveConsent).not.toHaveBeenCalled();
  });

  test('다른 기기에서 동의를 거뒀으면, 다시 누를 때 새로 묻는다', async () => {
    jest.mocked(fetchConsents).mockResolvedValueOnce({ location: DOCUMENT_VERSIONS.location });
    jest.mocked(recordLocationUse).mockRejectedValueOnce(new ConsentWithdrawnError());
    jest.mocked(confirm).mockResolvedValue(true);
    await renderPicker();
    expect(await screen.findByRole('alert')).toHaveTextContent(/다른 기기에서/);
    expect(confirm).not.toHaveBeenCalled();
    await press('내 주변 장소 다시 찾기');
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: /가까운 책방/ })).toBeOnTheScreen();
  });

  test('쓴 사실을 남기지 못하면 위치도 쓰지 않는다', async () => {
    jest.mocked(fetchConsents).mockResolvedValue({ location: DOCUMENT_VERSIONS.location });
    jest.mocked(recordLocationUse).mockRejectedValue(new Error('위치를 쓰지 못했어요.'));
    await renderPicker();
    expect(await screen.findByRole('alert')).toHaveTextContent('위치를 쓰지 못했어요.');
    expect(fetchNearbyPlaces).not.toHaveBeenCalled();
  });
});
