import { supabase } from '@/lib/supabase';

import { boundsAround, roundBounds } from './sharedPlace';
import { blockSharer, countBlocked, fetchPlaceBooks, fetchSharedCover, fetchSharedPlace, fetchSharedPlaces, reportBook, unblockAll } from './sharingService';
import { makeSharedBook, makeSharedPlace } from './testSharing';

jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn(), functions: { invoke: jest.fn() } } }));

const rpc = jest.mocked(supabase.rpc);
const respond = (data: unknown, error: unknown = null) => rpc.mockResolvedValue({ data, error } as never);
const BOUNDS = { south: 37, west: 126, north: 38, east: 127 };
const placeRow = { id: 'place-1', source: 'shop', name: '모의커피 한바다점', category: '카페', address: '모의특별시 모의로 1', lat: 37.5, lng: 126.5, book_count: 2 };
const bookRow = {
  entry_id: 'entry-1', source: 'yes24', source_item_id: '1', isbn13: '9791100000014', edition_label: null, title: null, author: null, publisher: null, has_cover: true, is_mine: false,
};

beforeEach(() => { jest.resetAllMocks(); });

test('지도 안에서 책이 놓인 장소를 가져온다', async () => {
  respond([placeRow]);
  expect(await fetchSharedPlaces(BOUNDS)).toEqual([makeSharedPlace()]);
  expect(rpc).toHaveBeenCalledWith('shared_places', { p_south: 37, p_west: 126, p_north: 38, p_east: 127 });
});

test('장소 하나를 가져오고, 공개된 책이 없으면 null이다', async () => {
  respond([placeRow]);
  expect(await fetchSharedPlace('place-1')).toEqual(makeSharedPlace());
  respond([]);
  expect(await fetchSharedPlace('place-1')).toBeNull();
});

test('장소에 놓인 책을 쪽 단위로 가져온다', async () => {
  respond(Array(20).fill(bookRow));
  expect(await fetchPlaceBooks('place-1', 1)).toEqual({ books: Array(20).fill(makeSharedBook({ hasCover: true })), hasMore: true });
  expect(rpc).toHaveBeenCalledWith('place_books', { p_place_id: 'place-1', p_offset: 20 });
  respond([{ ...bookRow, has_cover: false, is_mine: true }]);
  expect(await fetchPlaceBooks('place-1', 0)).toEqual({ books: [makeSharedBook({ isMine: true })], hasMore: false });
});

test('신고하고 차단하고, 차단을 푼다', async () => {
  respond(null);
  await reportBook('entry-1', 'cover');
  expect(rpc).toHaveBeenLastCalledWith('report_shared_book', { p_entry_id: 'entry-1', p_reason: 'cover' });
  await blockSharer('entry-1');
  expect(rpc).toHaveBeenLastCalledWith('block_sharer', { p_entry_id: 'entry-1' });
  await unblockAll();
  expect(rpc).toHaveBeenLastCalledWith('unblock_all_sharers');
  respond(3);
  expect(await countBlocked()).toBe(3);
});

test('실패한 까닭을 우리말로 알린다', async () => {
  respond(null, { code: 'XX000', message: 'secret' });
  await expect(fetchSharedPlaces(BOUNDS)).rejects.toThrow('불러오지 못했어요');
  await expect(reportBook('entry-1', 'cover')).rejects.toThrow('신고하지 못했어요');
  await expect(blockSharer('entry-1')).rejects.toThrow('차단하지 못했어요');
  await expect(unblockAll()).rejects.toThrow('차단을 풀지 못했어요');
  await expect(countBlocked()).rejects.toThrow('불러오지 못했어요');
  respond(null, { code: 'P0002', message: '' });
  await expect(reportBook('entry-1', 'cover')).rejects.toThrow('이미 사라졌거나');
  respond(null, { code: '54000', message: '' });
  await expect(reportBook('entry-1', 'cover')).rejects.toThrow('하루에');
});

test('지도 범위는 바깥쪽으로 10m 단위까지 맞춰, 가장자리의 장소를 빠뜨리지 않는다', () => {
  expect(roundBounds({ south: 37.12346, west: 126.98766, north: 37.23451, east: 127.00001 })).toEqual({ south: 37.1234, west: 126.9876, north: 37.2346, east: 127.0001 });
  expect(roundBounds({ south: -90, west: -180, north: 90, east: 180 })).toEqual({ south: -90, west: -180, north: 90, east: 180 });
});

test('지도를 열지 못하면 내 둘레나 전국을 찾는다', () => {
  expect(boundsAround({ lat: 37.5, lng: 127 })).toEqual({ south: 37.48, west: 126.975, north: 37.52, east: 127.025 });
  expect(boundsAround(null)).toEqual({ south: 33, west: 124, north: 39, east: 132 });
});

test('공개된 표지는 서버 함수에서 받고, 이상한 답은 쓰지 않는다', async () => {
  const invoke = jest.mocked(supabase.functions.invoke);
  invoke.mockResolvedValue({ data: { data: { jpegBase64: 'AQID' } }, error: null } as never);
  expect(await fetchSharedCover('entry-1')).toBe('data:image/jpeg;base64,AQID');
  expect(invoke).toHaveBeenCalledWith('covers', { body: { entryId: 'entry-1' } });
  invoke.mockResolvedValue({ data: { data: { jpegBase64: '<script>' } }, error: null } as never);
  await expect(fetchSharedCover('entry-1')).rejects.toThrow('표지를 불러오지 못했어요');
  invoke.mockResolvedValue({ data: null, error: new Error('404') } as never);
  await expect(fetchSharedCover('entry-1')).rejects.toThrow('표지를 불러오지 못했어요');
});
