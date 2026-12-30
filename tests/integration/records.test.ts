// 로컬 Supabase가 켜져 있어야 한다. 사진은 실제 저장소에 올린다.
import type { SupabaseClient } from '@supabase/supabase-js';

import { signIn, uniqueEmail } from './helpers';

const JPEG = { contentType: 'image/jpeg', upsert: true };
const bytes = (size: number, fill = 1) => new Uint8Array(size).fill(fill);

let alice: SupabaseClient;
let bob: SupabaseClient;
let entryId: string;
let editionId: string;
let coverPath: string;

beforeAll(async () => {
  alice = (await signIn(uniqueEmail('alice'))).client;
  bob = (await signIn(uniqueEmail('bob'))).client;
  const edition = await alice.from('book_editions').insert({ source: 'user', title: '독립출판 책', author: null, publisher: null }).select('id').single();
  editionId = edition.data!.id;
  const entry = await alice.from('library_entries').insert({ edition_id: editionId, status: 'reading' }).select('id, user_id').single();
  entryId = entry.data!.id;
  coverPath = `${entry.data!.user_id}/${entryId}/cover.jpg`;
});

const photosOf = (client: SupabaseClient) => client.storage.from('book-photos');

test('독서 기록을 고치면 그대로 남고, 남은 고칠 수 없다', async () => {
  const changes = { status: 'finished', rating: 4.5, review: '좋았다', total_pages: 320, current_page: 320, started_on: '2026-12-01', finished_on: '2026-12-20' };
  expect((await alice.from('library_entries').update(changes).eq('id', entryId).select(Object.keys(changes).join()).single()).data).toEqual(changes);
  expect((await bob.from('library_entries').update({ rating: 1 }).eq('id', entryId).select('id')).data).toEqual([]);
});

test('갈래와 다 읽은 기간으로 거른다', async () => {
  const idsBetween = async (genre: string, from: string, to: string) =>
    (await alice.from('library_entries').select('id').eq('genre', genre).gte('finished_on', from).lte('finished_on', to).order('shelved_on')).data;
  expect((await alice.from('library_entries').update({ genre: '문학' }).eq('id', entryId)).error).toBeNull();
  expect(await idsBetween('문학', '2026-12-20', '2026-12-31')).toEqual([{ id: entryId }]);
  expect(await idsBetween('문학', '2026-12-21', '2026-12-31')).toEqual([]);
  expect(await idsBetween('역사', '2026-12-20', '2026-12-31')).toEqual([]);
});

test('DB도 말이 안 되는 기록은 거부한다', async () => {
  expect((await alice.from('library_entries').update({ rating: 4.3 }).eq('id', entryId)).error?.code).toBe('23514');
  expect((await alice.from('library_entries').update({ current_page: 500, total_pages: 320 }).eq('id', entryId)).error?.code).toBe('23514');
});

test('읽은 쪽을 올리면 오늘 읽은 책으로 남고, 남은 볼 수 없다', async () => {
  const readingDaysOf = (client: SupabaseClient) => client.from('reading_days')
    .select('read_on, entry:library_entries(id, current_page, edition:book_editions(title), place:places(id))').order('read_on').order('recorded_at').order('entry_id');
  expect((await readingDaysOf(alice)).data).toEqual([]);
  expect((await alice.from('library_entries').update({ status: 'reading', current_page: 30, finished_on: null }).eq('id', entryId)).error).toBeNull();
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
  expect(await readingDaysOf(alice)).toMatchObject({ error: null, data: [{ read_on: today, entry: { id: entryId, current_page: 30, edition: { title: '독립출판 책' }, place: null } }] });
  expect((await readingDaysOf(bob)).data).toEqual([]);
});

test('올린 표지를 임시 주소로 보고, 새 사진으로 바꿀 수 있다', async () => {
  expect((await photosOf(alice).upload(coverPath, bytes(100), JPEG)).error).toBeNull();
  expect((await photosOf(alice).upload(coverPath, bytes(200, 2), JPEG)).error).toBeNull();
  const { data } = await photosOf(alice).createSignedUrls([coverPath], 60);
  const saved = new Uint8Array(await (await fetch(data![0]!.signedUrl!)).arrayBuffer());
  expect(saved).toEqual(bytes(200, 2));
});

test('남의 사진은 보거나 바꾸거나 지울 수 없다', async () => {
  expect((await photosOf(bob).createSignedUrls([coverPath], 60)).data?.[0]?.signedUrl ?? null).toBeNull();
  expect((await photosOf(bob).download(coverPath)).error).not.toBeNull();
  expect((await photosOf(bob).upload(coverPath, bytes(10), JPEG)).error).not.toBeNull();
  await photosOf(bob).remove([coverPath]);
  expect((await photosOf(alice).download(coverPath)).error).toBeNull();
  const publicUrl = photosOf(alice).getPublicUrl(coverPath).data.publicUrl;
  expect((await fetch(publicUrl)).ok).toBe(false);
});

test('JPEG가 아니거나 1MB를 넘는 사진은 받지 않는다', async () => {
  expect((await photosOf(alice).upload(coverPath, bytes(10), { contentType: 'image/png', upsert: true })).error).not.toBeNull();
  expect((await photosOf(alice).upload(coverPath, bytes(1024 * 1024 + 1), JPEG)).error).not.toBeNull();
});

test('서재에서 빼면 사진, 기록, 직접 등록한 책이 모두 지워진다', async () => {
  expect((await photosOf(alice).remove([coverPath])).error).toBeNull();
  expect((await photosOf(alice).download(coverPath)).error).not.toBeNull();
  expect((await alice.from('library_entries').delete().eq('id', entryId)).error).toBeNull();
  expect((await alice.from('book_editions').select('id').eq('id', editionId)).data).toEqual([]);
});
