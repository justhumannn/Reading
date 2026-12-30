import { makeEntry } from '@/features/library/testEntries';
import { supabase } from '@/lib/supabase';

import { fetchReadingDays } from './readingDays';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
const from = supabase.from as jest.Mock;

const entryRow = (id: string) => ({
  id, user_id: 'user-1', status: 'reading', rating: null, review: null, genre: null, total_pages: 320, current_page: 120,
  started_on: '2026-12-01', finished_on: null, cover_photo_at: null, spine_photo_at: null, place_photo_at: null, place: null, shared_place_id: null, hidden_at: null,
  edition: { id: 'edition-1', source: 'yes24', source_item_id: '1', isbn13: '9791100000014', edition_label: null, title: null, author: null, publisher: null },
});

function mockQuery(result: unknown) {
  const query: Record<string, jest.Mock> & { then?: unknown } = {};
  ['select', 'gte', 'lt', 'order'].forEach((name) => { query[name] = jest.fn(() => query); });
  query.then = (resolve: (value: unknown) => void) => resolve(result);
  from.mockReturnValue(query);
  return query;
}

beforeEach(() => jest.resetAllMocks());

test('그 달에 읽은 날만 먼저 읽은 순서로 묻는다', async () => {
  const query = mockQuery({ data: [], error: null });
  expect(await fetchReadingDays('2026-12')).toEqual([]);
  expect(from).toHaveBeenCalledWith('reading_days');
  expect(query.gte).toHaveBeenCalledWith('read_on', '2026-12-01');
  expect(query.lt).toHaveBeenCalledWith('read_on', '2027-01-01');
  expect(query.order!.mock.calls.map(([column]) => column)).toEqual(['read_on', 'recorded_at', 'entry_id']);
});

test('여러 권을 읽은 날에는 가장 먼저 읽은 책만 남긴다', async () => {
  mockQuery({
    data: [
      { read_on: '2026-12-29', entry: entryRow('first') },
      { read_on: '2026-12-29', entry: entryRow('second') },
      { read_on: '2026-12-30', entry: entryRow('second') },
    ],
    error: null,
  });
  expect(await fetchReadingDays('2026-12')).toEqual([
    { readOn: '2026-12-29', entry: makeEntry({ id: 'first' }) },
    { readOn: '2026-12-30', entry: makeEntry({ id: 'second' }) },
  ]);
});

test('불러오지 못하면 실패를 알린다', async () => {
  mockQuery({ data: null, error: new Error('offline') });
  await expect(fetchReadingDays('2026-12')).rejects.toThrow('offline');
});
