import { supabase } from '@/lib/supabase';

import { fetchEntries, fetchEntry, fetchStatusCounts, removeEntry, updateCustomBook, updateRecord } from './libraryService';
import { removePhotos } from './photoService';
import { makeEntry } from './testEntries';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
jest.mock('./photoService', () => ({ ...jest.requireActual('./photoService'), removePhotos: jest.fn() }));
const from = supabase.from as jest.Mock;

const row = {
  id: 'entry-1', user_id: 'user-1', status: 'reading', rating: null, review: null, total_pages: 320, current_page: 120,
  started_on: '2026-12-01', finished_on: null, cover_photo_at: null, spine_photo_at: null,
  edition: { id: 'edition-1', source: 'yes24', source_item_id: '1', isbn13: '9791100000014', edition_label: null, title: null, author: null, publisher: null },
};

/** 어떤 순서로 이어 불러도 마지막에 result를 돌려주는 쿼리. */
function mockQuery(result: unknown) {
  const query: Record<string, jest.Mock> & { then?: unknown } = {};
  ['select', 'order', 'range', 'eq', 'update', 'delete', 'single', 'maybeSingle'].forEach((name) => { query[name] = jest.fn(() => query); });
  query.then = (resolve: (value: unknown) => void) => resolve(result);
  from.mockReturnValue(query);
  return query;
}

beforeEach(() => jest.resetAllMocks());

test('최근에 고친 책부터 쪽 단위로 가져온다', async () => {
  const query = mockQuery({ data: Array(20).fill(row), error: null });
  const page = await fetchEntries(1);
  expect(page).toEqual({ entries: Array(20).fill(makeEntry()), hasMore: true });
  expect(query.range).toHaveBeenCalledWith(20, 39);
  mockQuery({ data: [row], error: null });
  expect((await fetchEntries(0)).hasMore).toBe(false);
});

test('책이 아무리 많아도 상태별 권수를 정확히 센다', async () => {
  const query = mockQuery({ count: 1234, error: null });
  expect(await fetchStatusCounts()).toEqual({ finished: 1234, reading: 1234, want: 1234 });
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
  await updateRecord('entry-1', { status: 'want' });
  expect(query.update).toHaveBeenCalledWith({ status: 'want' });
  expect(query.eq).toHaveBeenCalledWith('id', 'entry-1');
});

test('저장에 실패하거나 이미 지워진 기록이면 알려준다', async () => {
  mockQuery({ data: null, error: { code: '500' } });
  await expect(updateRecord('entry-1', { status: 'want' })).rejects.toThrow(/저장하지 못했어요/);
  mockQuery({ data: null, error: null });
  await expect(updateRecord('entry-1', { status: 'want' })).rejects.toThrow(/저장하지 못했어요/);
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
  expect(removePhotos).toHaveBeenCalledWith(entry, ['cover', 'spine']);
  expect(query.delete).toHaveBeenCalled();

  query.delete!.mockClear();
  jest.mocked(removePhotos).mockRejectedValue(new Error('offline'));
  await expect(removeEntry(entry)).rejects.toThrow();
  expect(query.delete).not.toHaveBeenCalled();
});
