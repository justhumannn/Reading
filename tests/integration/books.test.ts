// 로컬 Supabase와 함께 npm run mock:books, npm run functions:mock이 켜져 있어야 한다.
import type { SupabaseClient } from '@supabase/supabase-js';

import { newClient, signIn, uniqueEmail } from './helpers';

const NIGHT_LIBRARY = '9791100000014';
const LIBRARY_ONLY = '9791100000038';

let reader: SupabaseClient;
beforeAll(async () => { reader = (await signIn(uniqueEmail('books'))).client; });

async function call(client: SupabaseClient, body: Record<string, unknown>) {
  const { data, error } = await client.functions.invoke('books', { body });
  return error ? { status: error.context?.status, code: (await error.context.json()).error?.code } : data;
}

test('로그인하지 않으면 검색할 수 없다', async () => {
  expect(await call(newClient(), { action: 'search', query: '밤의 서재' })).toMatchObject({ status: 401 });
});

test('제목으로 찾고 다음 쪽을 이어 볼 수 있다', async () => {
  const first = await call(reader, { action: 'search', query: '모의 전집' });
  expect(first).toMatchObject({ success: true, data: { hasMore: true } });
  expect(first.data.items).toHaveLength(20);
  const second = await call(reader, { action: 'search', query: '모의 전집', page: 2 });
  expect(second.data).toMatchObject({ hasMore: false });
  expect(second.data.items).toHaveLength(5);
});

test('한 ISBN의 리커버 판본을 모두 보여준다', async () => {
  const { data } = await call(reader, { action: 'lookup', isbn13: NIGHT_LIBRARY });
  expect(data.items.map((book: { title: string }) => book.title).sort()).toEqual(['밤의 서재', '밤의 서재 (10주년 리커버)']);
});

test('예스24에 없는 책은 국립중앙도서관에서 찾는다', async () => {
  const { data } = await call(reader, { action: 'lookup', isbn13: LIBRARY_ONLY });
  expect(data.items).toMatchObject([{ source: 'nl', title: '도서관에만 있는 책' }]);
});

test('서점이 점검 중이면 결과 없음이 아니라 오류로 알린다', async () => {
  expect(await call(reader, { action: 'search', query: '점검중' })).toEqual({ status: 502, code: 'unavailable' });
});

test('고른 판본을 등록해 서재에 담고, 책 정보는 DB에 남기지 않는다', async () => {
  const input = { action: 'register', source: 'yes24', sourceItemId: '900000002' };
  const [first, second] = await Promise.all([call(reader, input), call(reader, input)]);
  expect(first.data.editionId).toBe(second.data.editionId);

  const edition = await reader.from('book_editions').select('source, source_item_id, isbn13, title, author, created_by').eq('id', first.data.editionId).single();
  expect(edition.data).toEqual({ source: 'yes24', source_item_id: '900000002', isbn13: NIGHT_LIBRARY, title: null, author: null, created_by: null });
  const entry = await reader.from('library_entries').insert({ edition_id: first.data.editionId, status: 'reading' }).select('status').single();
  expect(entry.data).toEqual({ status: 'reading' });
});

test('서점에 없는 상품은 등록할 수 없다', async () => {
  expect(await call(reader, { action: 'register', source: 'yes24', sourceItemId: '123' })).toEqual({ status: 404, code: 'not_found' });
});

test('목록에 없는 리커버는 나만 보는 판본으로 만들고 지울 수 있다', async () => {
  const created = await reader.from('book_editions').insert({ source: 'user', isbn13: NIGHT_LIBRARY, edition_label: '교보문고 리커버' }).select('id').single();
  expect(created.error).toBeNull();
  const other = (await signIn(uniqueEmail('other'))).client;
  expect((await other.from('book_editions').select('id').eq('id', created.data!.id)).data).toEqual([]);
  await reader.from('book_editions').delete().eq('id', created.data!.id);
  expect((await reader.from('book_editions').select('id').eq('id', created.data!.id)).data).toEqual([]);
});

test('서재의 책 정보를 순서대로 한 번에 가져온다', async () => {
  const { data } = await call(reader, { action: 'details', refs: [{ isbn13: LIBRARY_ONLY }, { source: 'yes24', sourceItemId: '900000002' }, { source: 'yes24', sourceItemId: '123' }] });
  expect(data.isComplete).toBe(true);
  expect(data.books).toMatchObject([{ title: '도서관에만 있는 책' }, { title: '밤의 서재 (10주년 리커버)', bookClass: '문학', lengthMm: 188, thicknessMm: 21 }, null]);
});
