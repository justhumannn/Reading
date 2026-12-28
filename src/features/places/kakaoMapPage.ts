import { z } from 'zod';

import type { Coords } from './place';

/** 카카오 디벨로퍼스의 'JavaScript SDK 도메인'에 등록한 주소와 같아야 지도가 열린다. http이면 지도 그림도 http로 받아 휴대폰이 막는다. */
export const MAP_PAGE_URL = 'https://localhost/';

/** 카카오맵은 단계가 작을수록 가깝다. 3단계는 1px이 1m이고, 한 단계마다 두 배로 넓어진다. */
const STREET_LEVEL = 3;
const KOREA = { lat: 36.3, lng: 127.8, level: 13 };
type MapStart = { lat: number; lng: number; level: number };
/** 이보다 넓게 보고 있으면 핀이 어느 건물을 가리키는지 알 수 없다. 5단계는 휴대폰 화면 너비가 약 1.5km다. */
const MAX_PIN_LEVEL = 5;
/** 지도 코드의 일부만 받아지면 오류도 없이 빈 화면으로 남으므로, 이만큼 기다렸다가 실패로 친다. */
const OPEN_TIMEOUT_MS = 15_000;

const mapKeySchema = z.string().regex(/^[a-z0-9]+$/i);
const messageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('moved'), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), level: z.number() }),
  z.object({ type: z.literal('failed') }),
]);

/** 페이지에 그대로 끼워 넣는 값이므로 글자와 숫자만 받는다. */
export function parseMapKey(value: string | undefined): string | null {
  return mapKeySchema.safeParse(value).data ?? null;
}

/** 지도 페이지가 보낸 말. 우리가 보낸 말이 아니면 undefined. */
export function parseMapMessage<T>(text: unknown, schema: z.ZodType<T>): T | undefined {
  if (typeof text !== 'string') return undefined;
  try {
    return schema.safeParse(JSON.parse(text)).data;
  } catch {
    return undefined;
  }
}

/** 핀이 가리키는 자리, 너무 넓게 보고 있으면 null, 지도를 열지 못했으면 'failed'. 우리가 보낸 말이 아니면 undefined. */
export function readMapMessage(text: unknown): Coords | null | 'failed' | undefined {
  const data = parseMapMessage(text, messageSchema);
  if (!data) return undefined;
  if (data.type === 'failed') return 'failed';
  return data.level <= MAX_PIN_LEVEL ? { lat: data.lat, lng: data.lng } : null;
}

/** 어느 지도에나 들어가는 코드. 지도를 열면 onOpen(map, maps)을 부른다. 앱과 따로 실행되므로 바깥 값을 쓰지 못하고, 옛 WebView를 위해 ES5로 쓴다. */
const PAGE_SCRIPT = `
var timer = setTimeout(fail, ${OPEN_TIMEOUT_MS});
function send(message) {
  var text = JSON.stringify(message);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text);
  else window.parent.postMessage(text, window.location.origin);
}
function fail() {
  clearTimeout(timer);
  send({ type: 'failed' });
}
function startMap() {
  window.kakao.maps.load(function () {
    try { openMap(); } catch (error) { fail(); }
  });
}
function openMap() {
  var maps = window.kakao.maps;
  var map = new maps.Map(document.getElementById('map'), {
    center: new maps.LatLng(start.lat, start.lng),
    level: start.level
  });
  map.setMaxLevel(${KOREA.level});
  map.addControl(new maps.ZoomControl(), maps.ControlPosition.TOPRIGHT);
  onOpen(map, maps);
  clearTimeout(timer);
}
// 문서에는 위경도(LatLng)라고 되어 있지만 카카오 고유 좌표(Coords)로 오기도 한다.
function toLatLng(point) {
  return point.toLatLng ? point.toLatLng() : point;
}`;

const PIN_SCRIPT = `
function onOpen(map, maps) {
  maps.event.addListener(map, 'idle', function () {
    var center = toLatLng(map.getCenter());
    send({ type: 'moved', lat: center.getLat(), lng: center.getLng(), level: map.getLevel() });
  });
}`;

/** 핀 하나를 맞추는 지도. */
export const buildMapPage = (mapKey: string, coords: Coords | null) => buildKakaoPage(mapKey, toMapStart(coords, STREET_LEVEL), PIN_SCRIPT);

/** 위치를 모르면 전국을 보여준다. */
export const toMapStart = (coords: Coords | null, level: number): MapStart => (coords ? { lat: coords.lat, lng: coords.lng, level } : KOREA);

/** script는 onOpen(map, maps)을 정의한다. 값을 끼워 넣지 않은, 앱이 정한 코드와 모양만 넘긴다. */
export function buildKakaoPage(mapKey: string, start: MapStart, script: string, css = ''): string {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>html, body, #map { width: 100%; height: 100%; margin: 0; overflow: hidden; }${css}</style>
<script>var start = ${JSON.stringify(start)};${PAGE_SCRIPT}${script}</script>
</head>
<body>
<div id="map"></div>
<script async src="https://dapi.kakao.com/v2/maps/sdk.js?appkey=${mapKey}&amp;autoload=false" onload="startMap()" onerror="fail()"></script>
</body>
</html>`;
}
