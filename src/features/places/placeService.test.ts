import { supabase } from '@/lib/supabase';

import { createPlace, fetchNearbyPlaces, fetchRecentPlaces, searchPlaces } from './placeService';

jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const rpc = jest.mocked(supabase.rpc);
const row = { id: 'p1', source: 'shop', name: '모의커피', category: '카페', address: '모의로 1', distance_m: 12 };
const respond = (data: unknown, error: unknown = null) => rpc.mockResolvedValue({ data, error } as never);

beforeEach(() => { jest.resetAllMocks(); });

test('주변을 찾을 때는 10m보다 자세한 위치를 보내지 않는다', async () => {
  respond([row]);
  expect(await fetchNearbyPlaces({ lat: 37.123456, lng: 127.987654 })).toEqual([{ id: 'p1', source: 'shop', name: '모의커피', category: '카페', address: '모의로 1', distanceM: 12 }]);
  expect(rpc).toHaveBeenCalledWith('nearby_places', { p_lat: 37.1235, p_lng: 127.9877 });
});

test('위치를 알 때만 위치를 함께 보내 이름으로 찾는다', async () => {
  respond([]);
  await searchPlaces('모의', null);
  expect(rpc).toHaveBeenLastCalledWith('search_places', { p_query: '모의' });
  await searchPlaces('모의', { lat: 37, lng: 127 });
  expect(rpc).toHaveBeenLastCalledWith('search_places', { p_query: '모의', p_lat: 37, p_lng: 127 });
});

test('불러오지 못하면 서버의 오류 문구 대신 우리말로 알린다', async () => {
  respond(null, { message: 'secret detail', code: 'XX000' });
  await expect(fetchRecentPlaces()).rejects.toThrow('장소를 불러오지 못했어요');
});

test('장소는 이름의 빈칸을 빼고, 10m 단위로 맞춘 자리에 만든다', async () => {
  respond([{ ...row, source: 'user', distance_m: null }]);
  expect((await createPlace(' 우리 집 ', { lat: 37.123456, lng: 127.1 })).source).toBe('user');
  expect(rpc).toHaveBeenCalledWith('create_place', { p_name: '우리 집', p_lat: 37.1235, p_lng: 127.1 });
});

test('이름이 없거나 너무 많이 만들면 까닭을 알려준다', async () => {
  await expect(createPlace('  ', { lat: 37, lng: 127 })).rejects.toThrow('장소 이름을 적어 주세요');
  expect(rpc).not.toHaveBeenCalled();
  respond(null, { message: '', code: '54000' });
  await expect(createPlace('집', { lat: 37, lng: 127 })).rejects.toThrow('500곳까지');
  respond([]);
  await expect(createPlace('집', { lat: 37, lng: 127 })).rejects.toThrow('만들지 못했어요');
});
