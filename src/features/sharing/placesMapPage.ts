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

/** 장소의 번호로 찾는 핀 사진. */
export type PinPhotos = Record<string, string | undefined>;

/** 지도에는 장소의 번호와 자리, 권수, 핀 사진만 보낸다. 이용자가 지은 이름과 책의 번호는 앱에만 둔다. */
export function toPins(places: SharedPlace[], photos: PinPhotos = {}): string {
  return JSON.stringify(places.map(({ id, lat, lng, bookCount }) => ({ id, lat, lng, count: bookCount, photo: photos[id] })));
}

/** 누르는 자리는 44px로 넉넉히 두고, 보이는 라벨만 작게 그린다. 사진이 있으면 권수를 사진의 오른쪽 아래 모서리에 겹친다. */
const PIN_CSS = `
.pin { min-width: 44px; height: 44px; padding: 0; border: 0; background: none; cursor: pointer; }
.pin span { display: inline-block; min-width: 14px; padding: 4px 7px; border: 2px solid ${colors.ink}; border-radius: ${radius}px; background: ${colors.label}; color: ${colors.ink}; font: 700 14px/18px sans-serif; }
.pin.photo { position: relative; width: 56px; height: 56px; }
.pin img { display: block; box-sizing: border-box; width: 56px; height: 56px; border: 2px solid ${colors.ink}; border-radius: ${radius}px; background: ${colors.label}; object-fit: cover; }
.pin.photo span { position: absolute; right: -6px; bottom: -6px; }
.pin:focus-visible img, .pin:focus-visible span { outline: 3px solid ${colors.ink}; outline-offset: 2px; }`;

const PLACES_SCRIPT = `
var shown = { pins: {} };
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
function createPhoto(button, url) {
  var photo = document.createElement('img');
  photo.alt = '';
  photo.onerror = function () {
    button.removeChild(photo);
    button.className = 'pin';
  };
  photo.src = url;
  button.className = 'pin photo';
  return photo;
}
function createPin(place) {
  var maps = window.kakao.maps;
  var button = document.createElement('button');
  var label = document.createElement('span');
  label.textContent = place.count;
  button.className = 'pin';
  button.setAttribute('aria-label', '책 ' + place.count + '권이 놓인 장소');
  if (place.photo) button.appendChild(createPhoto(button, place.photo));
  button.appendChild(label);
  button.onclick = function () { send({ type: 'picked', id: place.id }); };
  return new maps.CustomOverlay({ map: shown.map, position: new maps.LatLng(place.lat, place.lng), content: button, yAnchor: 0.5, zIndex: place.count, clickable: true });
}
// 그대로인 핀은 두고 바뀐 핀만 다시 꽂아, 지도를 움직일 때 사진이 깜빡이지 않게 한다.
function receive(text) {
  var next = {};
  JSON.parse(text).forEach(function (place) {
    var key = JSON.stringify(place);
    var old = shown.pins[place.id];
    next[place.id] = old && old.key === key ? old : { key: key, overlay: createPin(place) };
  });
  Object.keys(shown.pins).forEach(function (id) {
    if (next[id] !== shown.pins[id]) shown.pins[id].overlay.setMap(null);
  });
  shown.pins = next;
}`;

/** 책이 놓인 장소를 둘러보는 지도. */
export const buildPlacesMapPage = (mapKey: string, coords: Coords | null) => buildKakaoPage(mapKey, toMapStart(coords, BROWSE_LEVEL), PLACES_SCRIPT, PIN_CSS);
