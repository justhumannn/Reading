// 로컬 Supabase와 서버 함수(npm run functions:serve)가 켜져 있어야 한다. 표지는 실제 저장소에 올린다.
import type { SupabaseClient } from '@supabase/supabase-js';

import { signIn, uniqueEmail } from './helpers';

// 실제 장소와 섞이지 않도록 바다 한가운데를 쓰고, 다른 실행과 겹치지 않게 자리를 흩는다.
const LAT = 30 + Math.random();
const LNG = 131 + Math.random();
const AROUND = { p_south: LAT - 0.001, p_west: LNG - 0.001, p_north: LAT + 0.001, p_east: LNG + 0.001 };
const NAME = `통합시험 벤치 ${Date.now()}`;

let alice: SupabaseClient;
let bob: SupabaseClient;
let aliceId: string;
let placeId: string;
let entryId: string;
let coverPath: string;
let placePath: string;

const booksAt = async (client: SupabaseClient) => (await client.rpc('place_books', { p_place_id: placeId })).data as Record<string, unknown>[];
const placesAround = async (client: SupabaseClient) => (await client.rpc('shared_places', AROUND)).data as Record<string, unknown>[];
const share = (shared: string | null) => alice.from('library_entries').update({ shared_place_id: shared }).eq('id', entryId);

beforeAll(async () => {
  alice = (await signIn(uniqueEmail('alice'))).client;
  bob = (await signIn(uniqueEmail('bob'))).client;
  aliceId = (await alice.auth.getUser()).data.user!.id;
  placeId = (await alice.rpc('create_place', { p_name: NAME, p_lat: LAT, p_lng: LNG })).data[0].id;
  const edition = await alice.from('book_editions').insert({ source: 'user', title: '공유 시험 책' }).select('id').single();
  const entry = await alice.from('library_entries')
    .insert({ edition_id: edition.data!.id, status: 'finished', review: '비밀 독후감', rating: 5, place_id: placeId }).select('id').single();
  entryId = entry.data!.id;
  coverPath = `${aliceId}/${entryId}/cover.jpg`;
  const uploaded = await alice.storage.from('book-photos').upload(coverPath, new Uint8Array(100).fill(1), { contentType: 'image/jpeg', upsert: true });
  expect(uploaded.error).toBeNull();
  await alice.from('library_entries').update({ cover_photo_at: new Date().toISOString() }).eq('id', entryId);
});

const uploadPlacePhoto = async () => {
  const photos = alice.storage.from('book-photos');
  placePath = `${aliceId}/${entryId}/place.jpg`;
  for (const [path, byte] of [[placePath, 2], [placePath.replace('place.jpg', 'place-thumb.jpg'), 3]] as const) {
    expect((await photos.upload(path, new Uint8Array(100).fill(byte), { contentType: 'image/jpeg', upsert: true })).error).toBeNull();
  }
  expect((await alice.from('library_entries').update({ place_photo_at: new Date().toISOString() }).eq('id', entryId)).error).toBeNull();
};
const askCovers = async (client: SupabaseClient, body: object) => (await client.functions.invoke('covers', { body })).data?.data;

const coverFor = async (client: SupabaseClient) => (await client.functions.invoke('covers', { body: { entryId } })).data as { data: { jpegBase64: string } } | null;

test('공개하기 전에는 장소, 책, 표지가 모두 보이지 않는다', async () => {
  expect(await placesAround(bob)).toEqual([]);
  expect(await booksAt(bob)).toEqual([]);
  expect(await coverFor(bob)).toBeNull();
});

test('공개하면 책과 장소와 표지만 보이고, 누구의 책인지는 어디에도 없다', async () => {
  expect((await share(placeId)).error).toBeNull();
  const places = await placesAround(bob);
  const books = await booksAt(bob);
  expect(places).toEqual([expect.objectContaining({ id: placeId, name: NAME, book_count: 1 })]);
  expect(books).toEqual([expect.objectContaining({ entry_id: entryId, title: '공유 시험 책', has_cover: true, is_mine: false })]);
  const cover = await bob.functions.invoke('covers', { body: { entryId } });
  expect(Buffer.from(cover.data.data.jpegBase64, 'base64')).toEqual(Buffer.alloc(100, 1));
  const seen = JSON.stringify([places, books, cover.data, [...(cover.response?.headers ?? [])]]);
  for (const secret of [aliceId, '비밀 독후감', 'alice-', 'last-modified']) expect(seen).not.toContain(secret);
});

test('책과 함께 찍은 장소 사진이 지도와 장소에 보이고, 누가 찍었는지는 드러나지 않는다', async () => {
  expect(await placesAround(bob)).toEqual([expect.objectContaining({ photo_entry_id: null })]);
  expect(await askCovers(bob, { entryId, kind: 'place' })).toBeUndefined();
  await uploadPlacePhoto();
  const places = await placesAround(bob);
  const books = await booksAt(bob);
  expect(places).toEqual([expect.objectContaining({ photo_entry_id: entryId })]);
  expect(books).toEqual([expect.objectContaining({ has_place_photo: true })]);
  const photo = await askCovers(bob, { entryId, kind: 'place' });
  expect(Buffer.from(photo.jpegBase64, 'base64')).toEqual(Buffer.alloc(100, 2));
  const pins = await askCovers(bob, { pinEntryIds: [entryId, placeId] });
  expect(pins.photos).toEqual([{ entryId, jpegBase64: Buffer.alloc(100, 3).toString('base64') }]);
  expect(JSON.stringify([places, books, photo, pins])).not.toContain(aliceId);
  expect((await bob.storage.from('book-photos').createSignedUrl(placePath, 60)).error).not.toBeNull();
});

test('까닭 없이 신고해도 누구의 책인지 오류에 드러나지 않는다', async () => {
  const { error } = await bob.rpc('report_shared_book', { p_entry_id: entryId, p_reason: null });
  expect(error?.code).toBe('22023');
  expect(JSON.stringify(error)).not.toContain(aliceId);
});

test('남은 공개된 표지의 파일을 직접 보거나 바꾸거나 지울 수 없다', async () => {
  const photos = bob.storage.from('book-photos');
  expect((await photos.list(`${aliceId}/${entryId}`)).data).toEqual([]);
  expect((await photos.info(coverPath)).error).not.toBeNull();
  expect((await photos.createSignedUrl(coverPath, 60)).error).not.toBeNull();
  expect((await photos.upload(coverPath, new Uint8Array(5), { contentType: 'image/jpeg', upsert: true })).error).not.toBeNull();
  await photos.remove([coverPath]);
  expect(await coverFor(alice)).not.toBeNull();
});

test('차단하면 보이지 않고, 풀면 다시 보인다', async () => {
  expect((await bob.rpc('block_sharer', { p_entry_id: entryId })).error).toBeNull();
  expect(await booksAt(bob)).toEqual([]);
  expect(await coverFor(bob)).toBeNull();
  expect(await askCovers(bob, { pinEntryIds: [entryId] })).toEqual({ photos: [] });
  expect((await bob.rpc('count_blocked_sharers')).data).toBe(1);
  expect((await bob.rpc('unblock_all_sharers')).error).toBeNull();
  expect(await booksAt(bob)).toHaveLength(1);
});

test('신고한 책은 나에게만 사라지고, 공개를 그만두면 모두에게 사라진다', async () => {
  expect((await bob.rpc('report_shared_book', { p_entry_id: entryId, p_reason: 'cover' })).error).toBeNull();
  expect(await booksAt(bob)).toEqual([]);
  expect(await booksAt(alice)).toHaveLength(1);
  expect((await share(null)).error).toBeNull();
  expect(await booksAt(alice)).toEqual([]);
  expect((await alice.from('library_entries').select('place_photo_at').eq('id', entryId).single()).data).toEqual({ place_photo_at: null });
  expect((await bob.rpc('report_shared_book', { p_entry_id: entryId, p_reason: 'cover' })).error?.code).toBe('P0002');
});
