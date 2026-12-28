import { parseMapKey } from '@/lib/publicKeys';

import { buildMapPage, readMapMessage } from './kakaoMapPage';

test('지도 키는 글자와 숫자만 받는다', () => {
  expect(parseMapKey('abc123XYZ')).toBe('abc123XYZ');
  for (const wrong of [undefined, '', 'a b', '"><script>', 'key&libraries=x']) expect(parseMapKey(wrong)).toBeNull();
});

test('지도가 보낸 자리를 읽고, 너무 넓게 보고 있으면 자리로 치지 않는다', () => {
  const moved = { type: 'moved', lat: 37.5, lng: 127, level: 5 };
  expect(readMapMessage(JSON.stringify(moved))).toEqual({ lat: 37.5, lng: 127 });
  expect(readMapMessage(JSON.stringify({ ...moved, level: 6 }))).toBeNull();
  expect(readMapMessage('{"type":"failed"}')).toBe('failed');
});

test('모르는 말은 흘려듣는다', () => {
  for (const text of ['안녕', '{}', '{"type":"moved","lat":91,"lng":0,"level":3}', '{"type":"moved","lat":"1"}', { type: 'failed' }, undefined]) expect(readMapMessage(text)).toBeUndefined();
});

const CENTER = { getLat: () => 37.1, getLng: () => 127.2 };

/** 페이지의 코드를 가짜 카카오맵과 함께 실행한다. */
function runPage(html: string, center: object = CENTER) {
  const sent: unknown[] = [];
  const listeners: Record<string, () => void> = {};
  const map = { getCenter: () => center, getLevel: () => 3, setMaxLevel: jest.fn(), addControl: jest.fn() };
  const MapClass = jest.fn((..._args: unknown[]) => map);
  const load = jest.fn((callback: () => void) => callback());
  const window = {
    ReactNativeWebView: { postMessage: (text: string) => sent.push(readMapMessage(text)) },
    kakao: {
      maps: {
        load, Map: MapClass, LatLng: jest.fn((lat, lng) => ({ lat, lng })), ZoomControl: jest.fn(), ControlPosition: { TOPRIGHT: 3 },
        event: { addListener: (_: unknown, event: string, listener: () => void) => { listeners[event] = listener; } },
      },
    },
  };
  const document = { getElementById: (id: string) => id };
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1];
  const start = new Function('window', 'document', `${script}\nreturn startMap;`)(window, document) as () => void;
  return { sent, listeners, load, MapClass, start };
}

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

test('내 위치에서 지도를 열고, 멈출 때마다 가운데 자리를 보낸다', () => {
  const html = buildMapPage('mapkey1', { lat: 37.5, lng: 127 });
  expect(html).toContain('src="https://dapi.kakao.com/v2/maps/sdk.js?appkey=mapkey1&amp;autoload=false" onload="startMap()" onerror="fail()"');
  const page = runPage(html);
  page.start();
  expect(page.MapClass).toHaveBeenCalledWith('map', { center: expect.objectContaining({ lat: 37.5, lng: 127 }), level: 3 });
  page.listeners.idle!();
  expect(page.sent).toEqual([{ lat: 37.1, lng: 127.2 }]);
});

test('카카오 고유 좌표로 온 가운데 자리도 위도와 경도로 바꾼다', () => {
  const page = runPage(buildMapPage('mapkey1', null), { getX: () => 495140, getY: () => 1129712, toLatLng: () => CENTER });
  page.start();
  page.listeners.idle!();
  expect(page.sent).toEqual([{ lat: 37.1, lng: 127.2 }]);
});

test('위치를 모르면 전국을 보여준다', () => {
  const page = runPage(buildMapPage('mapkey1', null));
  page.start();
  expect(page.MapClass).toHaveBeenCalledWith('map', expect.objectContaining({ level: 13 }));
});

test('지도 코드가 오류를 내면 앱에 알린다', () => {
  const page = runPage(buildMapPage('mapkey1', null));
  page.MapClass.mockImplementation(() => { throw new Error('지도 오류'); });
  page.start();
  expect(page.sent).toEqual(['failed']);
});

test('지도가 끝내 열리지 않으면 앱에 알리고, 열렸으면 알리지 않는다', () => {
  const stuck = runPage(buildMapPage('mapkey1', null));
  stuck.load.mockImplementation(() => undefined);
  stuck.start();
  const opened = runPage(buildMapPage('mapkey1', null));
  opened.start();
  jest.runAllTimers();
  expect(stuck.sent).toEqual(['failed']);
  expect(opened.sent).toEqual([]);
});
