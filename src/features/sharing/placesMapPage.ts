import { z } from 'zod';

import { parsePageMessage } from '@/components/pageMessage';
import { buildKakaoPage, toMapStart } from '@/features/places/kakaoMapPage';
import type { Coords } from '@/features/places/place';
import { colors, radius } from '@/theme';

import type { SharedPlace } from './sharedPlace';

/** 휴대폰 화면 너비가 약 3km다. 걸어갈 만한 곳이 한눈에 들어온다. */
const BROWSE_LEVEL = 6;

const messageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('viewed'), south: z.number().min(-90), west: z.number().min(-180), north: z.number().max(90), east: z.number().max(180) })
    .refine(({ south, west, north, east }) => south < north && west < east),
  z.object({ type: z.literal('picked'), id: z.string() }),
  z.object({ type: z.literal('failed') }),
]);

export const readPlacesMessage = (text: unknown) => parsePageMessage(text, messageSchema);

/** 지도에는 번호와 자리, 권수만 보낸다. 이용자가 지은 이름은 앱의 목록에서만 보여준다. */
export function toPins(places: SharedPlace[]): string {
  return JSON.stringify(places.map(({ id, lat, lng, bookCount }) => ({ id, lat, lng, count: bookCount })));
}

/** 누르는 자리는 44px로 넉넉히 두고, 보이는 라벨만 작게 그린다. */
const PIN_CSS = `
.pin { min-width: 44px; height: 44px; padding: 0; border: 0; background: none; cursor: pointer; }
.pin span { display: inline-block; min-width: 14px; padding: 4px 7px; border: 2px solid ${colors.ink}; border-radius: ${radius}px; background: ${colors.label}; color: ${colors.ink}; font: 700 14px/18px sans-serif; }
.pin:focus-visible span { outline: 3px solid ${colors.ink}; outline-offset: 2px; }`;

const PLACES_SCRIPT = `
var shown = { pins: [] };
function onOpen(map, maps) {
  function sendView() {
    var bounds = map.getBounds();
    var from = toLatLng(bounds.getSouthWest());
    var to = toLatLng(bounds.getNorthEast());
    send({ type: 'viewed', south: from.getLat(), west: from.getLng(), north: to.getLat(), east: to.getLng() });
  }
  shown.map = map;
  maps.event.addListener(map, 'idle', sendView);
  sendView();
}
function createPin(place) {
  var maps = window.kakao.maps;
  var button = document.createElement('button');
  var label = document.createElement('span');
  label.textContent = place.count;
  button.className = 'pin';
  button.setAttribute('aria-label', '책 ' + place.count + '권이 놓인 장소');
  button.appendChild(label);
  button.onclick = function () { send({ type: 'picked', id: place.id }); };
  return new maps.CustomOverlay({ map: shown.map, position: new maps.LatLng(place.lat, place.lng), content: button, yAnchor: 0.5, zIndex: place.count, clickable: true });
}
function receive(text) {
  shown.pins.forEach(function (pin) { pin.setMap(null); });
  shown.pins = JSON.parse(text).map(createPin);
}`;

/** 책이 놓인 장소를 둘러보는 지도. */
export const buildPlacesMapPage = (mapKey: string, coords: Coords | null) => buildKakaoPage(mapKey, toMapStart(coords, BROWSE_LEVEL), PLACES_SCRIPT, PIN_CSS);
