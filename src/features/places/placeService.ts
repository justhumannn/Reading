import { z } from 'zod';

import { supabase } from '@/lib/supabase';

import { type Coords, type Place, placeSchema } from './place';

export const MAX_PLACE_NAME = 100;
export const MAX_PLACE_QUERY = 100;

const LOAD_FAILED = '장소를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
const TOO_MANY_PLACES = '54000';

/** 어느 건물인지 아는 데는 10m 단위면 충분하므로, 서버에는 그보다 자세한 위치를 보내지 않는다. */
const blur = (degrees: number) => Math.round(degrees * 10_000) / 10_000;

async function callPlaces(name: string, params: Record<string, unknown>, failMessage: string): Promise<Place[]> {
  // 좌표가 주소(URL)에 남지 않도록 rpc의 기본 방식인 POST를 그대로 쓴다.
  const { data, error } = await supabase.rpc(name, params);
  if (error) throw new Error(error.code === TOO_MANY_PLACES ? '장소는 500곳까지 만들 수 있어요.' : failMessage);
  return z.array(placeSchema).parse(data);
}

export const fetchNearbyPlaces = ({ lat, lng }: Coords) => callPlaces('nearby_places', { p_lat: blur(lat), p_lng: blur(lng) }, LOAD_FAILED);

export const searchPlaces = (query: string, coords: Coords | null) =>
  callPlaces('search_places', { p_query: query, ...(coords ? { p_lat: blur(coords.lat), p_lng: blur(coords.lng) } : {}) }, LOAD_FAILED);

export const fetchRecentPlaces = () => callPlaces('recent_places', {}, LOAD_FAILED);

export async function createPlace(name: string, { lat, lng }: Coords): Promise<Place> {
  const trimmed = name.trim();
  if (trimmed === '') throw new Error('장소 이름을 적어 주세요.');
  const [place] = await callPlaces('create_place', { p_name: trimmed, p_lat: blur(lat), p_lng: blur(lng) }, '장소를 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
  if (!place) throw new Error('장소를 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
  return place;
}
