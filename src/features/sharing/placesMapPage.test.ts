import { buildPlacesMapPage, readPlacesMessage, toPins } from './placesMapPage';
import { makeSharedPlace } from './testSharing';

const point = (lat: number, lng: number) => ({ getLat: () => lat, getLng: () => lng });

function runPage(html: string) {
  const sent: unknown[] = [];
  const listeners: Record<string, () => void> = {};
  const overlays: { options: { content: { textContent: string; onclick: () => void } }; setMap: jest.Mock }[] = [];
  const map = { getBounds: () => ({ getSouthWest: () => point(37, 126), getNorthEast: () => ({ toLatLng: () => point(38, 127) }) }), setMaxLevel: jest.fn(), addControl: jest.fn() };
  const window = {
    ReactNativeWebView: { postMessage: (text: string) => sent.push(readPlacesMessage(text)) },
    kakao: {
      maps: {
        load: (callback: () => void) => callback(), Map: jest.fn(() => map), LatLng: jest.fn((lat, lng) => ({ lat, lng })), ZoomControl: jest.fn(), ControlPosition: { TOPRIGHT: 3 },
        CustomOverlay: jest.fn((options) => { const overlay = { options, setMap: jest.fn() }; overlays.push(overlay); return overlay; }),
        event: { addListener: (_: unknown, event: string, listener: () => void) => { listeners[event] = listener; } },
      },
    },
  };
  const document = { getElementById: (id: string) => id, createElement: () => ({ setAttribute: jest.fn(), appendChild: jest.fn() }) };
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1];
  const page = new Function('window', 'document', `${script}\nreturn { startMap: startMap, receive: receive };`)(window, document) as { startMap: () => void; receive: (text: string) => void };
  return { ...page, sent, listeners, overlays };
}

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

test('지도를 열자마자, 그리고 움직일 때마다 보이는 범위를 보낸다', () => {
  const page = runPage(buildPlacesMapPage('mapkey1', null));
  page.startMap();
  const viewed = { type: 'viewed', south: 37, west: 126, north: 38, east: 127 };
  expect(page.sent).toEqual([viewed]);
  page.listeners.idle!();
  expect(page.sent).toEqual([viewed, viewed]);
});

test('받은 장소마다 핀을 꽂고, 새로 받으면 전의 핀을 치운다', () => {
  const page = runPage(buildPlacesMapPage('mapkey1', { lat: 37.5, lng: 127 }));
  page.startMap();
  page.receive(toPins([makeSharedPlace(), makeSharedPlace({ id: 'place-2' })]));
  expect(page.overlays).toHaveLength(2);
  page.overlays[1]!.options.content.onclick();
  expect(page.sent.at(-1)).toEqual({ type: 'picked', id: 'place-2' });
  page.receive(toPins([]));
  expect(page.overlays.every(({ setMap }) => setMap.mock.calls.length === 1)).toBe(true);
});

test('이용자가 지은 장소 이름은 지도 페이지에 넣지 않는다', () => {
  expect(JSON.parse(toPins([makeSharedPlace({ name: '</script><script>alert(1)' })]))).toEqual([{ id: 'place-1', lat: 37.5, lng: 126.5, count: 2 }]);
});

test('모르는 말과 말이 안 되는 범위는 흘려듣는다', () => {
  expect(readPlacesMessage('{"type":"failed"}')).toEqual({ type: 'failed' });
  for (const text of ['안녕', '{}', '{"type":"picked"}', '{"type":"viewed","south":38,"west":126,"north":37,"east":127}', '{"type":"viewed","south":-91,"west":126,"north":37,"east":127}']) {
    expect(readPlacesMessage(text)).toBeUndefined();
  }
});
