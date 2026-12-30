import { supabase } from '@/lib/supabase';

import { fetchEntries, fetchEntry, fetchStatusCounts, removeEntry, updateCustomBook, updateRecord } from './libraryService';
import { removePhotos } from './photoService';
import { makeEntry } from './testEntries';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
jest.mock('./photoService', () => ({ ...jest.requireActual('./photoService'), removePhotos: jest.fn() }));
const from = supabase.from as jest.Mock;

const row = {
  id: 'entry-1', user_id: 'user-1', status: 'reading', rating: null, review: null, genre: null, total_pages: 320, current_page: 120,
  started_on: '2026-12-01', finished_on: null, cover_photo_at: null, spine_photo_at: null, place_photo_at: null, place: null, shared_place_id: null, hidden_at: null,
  edition: { id: 'edition-1', source: 'yes24', source_item_id: '1', isbn13: '9791100000014', edition_label: null, title: null, author: null, publisher: null },
};

/** 어떤 순서로 이어 불러도 마지막에 result를 돌려주는 쿼리. */
function mockQuery(result: unknown) {
  const query: Record<string, jest.Mock> & { then?: unknown } = {};
  ['select', 'order', 'range', 'eq', 'is', 'not', 'neq', 'gte', 'lte', 'update', 'delete', 'single', 'maybeSingle'].forEach((name) => { query[name] = jest.fn(() => query); });
  query.then = (resolve: (value: unknown) => void) => resolve(result);
  from.mockReturnValue(query);
  return query;
}

const EVERYTHING = { status: null, genre: null, from: null, to: null } as const;

beforeEach(() => jest.resetAllMocks());

test('최근에 고친 책부터 쪽 단위로 가져온다', async () => {
  const query = mockQuery({ data: Array(20).fill(row), count: 45, error: null });
  const page = await fetchEntries(1, EVERYTHING);
  expect(page).toEqual({ entries: Array(20).fill(makeEntry()), hasMore: true, total: 45 });
  expect(query.order!.mock.calls[0]).toEqual(['updated_at', { ascending: false }]);
  expect(query.eq).not.toHaveBeenCalled();
  expect(query.range).toHaveBeenCalledWith(20, 39);
  mockQuery({ data: [row], count: 1, error: null });
  expect((await fetchEntries(0, EVERYTHING)).hasMore).toBe(false);
});

test('고른 갈래와 기간의 다 읽은 책을 나중에 읽은 순서로 가져온다', async () => {
  const query = mockQuery({ data: [], count: 0, error: null });
  await fetchEntries(0, { status: 'finished', genre: '문학', from: '2026-01-01', to: '2026-12-31' });
  expect(query.eq!.mock.calls).toEqual([['status', 'finished'], ['genre', '문학']]);
  expect(query.gte).toHaveBeenCalledWith('finished_on', '2026-01-01');
  expect(query.lte).toHaveBeenCalledWith('finished_on', '2026-12-31');
  expect(query.order!.mock.calls[0]).toEqual(['shelved_on', { ascending: false }]);
  await fetchEntries(0, { ...EVERYTHING, genre: 'none' });
  expect(query.is).toHaveBeenCalledWith('genre', null);
});

test('책장에는 먼저 읽은 책부터 가져온다', async () => {
  const query = mockQuery({ data: [], count: 0, error: null });
  await fetchEntries(0, { ...EVERYTHING, status: 'finished', isOldestFirst: true });
  expect(query.order!.mock.calls).toEqual([['shelved_on', { ascending: true }], ['created_at', { ascending: true }], ['id']]);
});

test('책장에는 아직 읽지 않은 책도 담은 순서대로 꽂는다', async () => {
  const query = mockQuery({ data: [], count: 0, error: null });
  await fetchEntries(0, { ...EVERYTHING, status: 'owned', isOldestFirst: true });
  expect(query.eq).toHaveBeenCalledWith('status', 'owned');
  expect(query.order!.mock.calls[0]).toEqual(['shelved_on', { ascending: true }]);
});

test('독후감을 쓴 책만 가져온다', async () => {
  const query = mockQuery({ data: [], count: 0, error: null });
  await fetchEntries(0, EVERYTHING);
  expect(query.not).not.toHaveBeenCalled();
  await fetchEntries(0, { ...EVERYTHING, hasReview: true });
  expect(query.not).toHaveBeenCalledWith('review', 'is', null);
  expect(query.not).toHaveBeenCalledWith('status', 'in', '(want,owned)');
});

test('책이 아무리 많아도 상태별 권수를 정확히 센다', async () => {
  const query = mockQuery({ count: 1234, error: null });
  expect(await fetchStatusCounts()).toEqual({ finished: 1234, reading: 1234, owned: 1234, want: 1234 });
  expect(query.select).toHaveBeenCalledWith('id', { count: 'exact', head: true });
  expect(query.eq).toHaveBeenCalledWith('status', 'want');
  mockQuery({ count: null, error: new Error('offline') });
  await expect(fetchStatusCounts()).rejects.toThrow('offline');
});

test('기록 하나를 가져오고, 없으면 null이다', async () => {
  mockQuery({ data: row, error: null });
  expect(await fetchEntry('entry-1')).toEqual(makeEntry());
  mockQuery({ data: null, error: null });
  expect(await fetchEntry('entry-1')).toBeNull();
});

test('기록을 고친다', async () => {
  const query = mockQuery({ data: { id: 'entry-1' }, error: null });
  await updateRecord('entry-1', { status: 'want', genre: null });
  expect(query.update).toHaveBeenCalledWith({ status: 'want', genre: null });
  expect(query.eq).toHaveBeenCalledWith('id', 'entry-1');
});

test('저장에 실패하거나 이미 지워진 기록이면 알려준다', async () => {
  mockQuery({ data: null, error: { code: '500' } });
  await expect(updateRecord('entry-1', { status: 'want', genre: null })).rejects.toThrow(/저장하지 못했어요/);
  mockQuery({ data: null, error: null });
  await expect(updateRecord('entry-1', { status: 'want', genre: null })).rejects.toThrow(/저장하지 못했어요/);
});

test('공개할 수 없는 낱말이 있으면 무엇을 고쳐야 하는지 알려준다', async () => {
  mockQuery({ data: null, error: { code: 'RD001' } });
  await expect(updateRecord('entry-1', { status: 'want', genre: null })).rejects.toThrow(/나만 보기/);
  await expect(updateCustomBook('edition-2', { title: 'x', author: null, publisher: null })).rejects.toThrow(/공개할 수 없는 낱말/);
});

test('직접 등록한 책의 정보를 고친다', async () => {
  const query = mockQuery({ data: { id: 'edition-2' }, error: null });
  await updateCustomBook('edition-2', { title: '고친 제목', author: null, publisher: null });
  expect(query.update).toHaveBeenCalledWith({ title: '고친 제목', author: null, publisher: null });
});

test('서재에서 뺄 때 사진부터 지우고, 사진을 못 지우면 기록을 남긴다', async () => {
  const query = mockQuery({ error: null });
  const entry = makeEntry({ coverPhotoAt: '2026-12-28T00:00:00Z' });
  await removeEntry(entry);
  expect(removePhotos).toHaveBeenCalledWith(entry, ['cover', 'spine', 'place']);
  expect(query.delete).toHaveBeenCalled();

  query.delete!.mockClear();
  jest.mocked(removePhotos).mockRejectedValue(new Error('offline'));
  await expect(removeEntry(entry)).rejects.toThrow();
  expect(query.delete).not.toHaveBeenCalled();
});
