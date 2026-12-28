// 로컬 Supabase가 켜져 있어야 한다.
import type { SupabaseClient } from '@supabase/supabase-js';

import { signIn, uniqueEmail } from './helpers';

// 실제 장소와 섞이지 않도록 바다 한가운데를 쓴다.
const HERE = { p_lat: 31.5, p_lng: 129.5 };
const NAME = `통합시험 책방 ${Date.now()}`;

let alice: SupabaseClient;
let bob: SupabaseClient;
let placeId: string;

beforeAll(async () => {
  alice = (await signIn(uniqueEmail('alice'))).client;
  bob = (await signIn(uniqueEmail('bob'))).client;
  const { data, error } = await alice.rpc('create_place', { p_name: NAME, ...HERE });
  expect(error).toBeNull();
  placeId = data[0].id;
});

const idsFrom = async (client: SupabaseClient, name: string, params: object) => {
  const { data, error } = await client.rpc(name, params);
  expect(error).toBeNull();
  return (data as { id: string }[]).map((place) => place.id);
};

test('만든 장소를 주변과 이름으로 찾고, 남에게는 보이지 않는다', async () => {
  expect(await idsFrom(alice, 'nearby_places', HERE)).toContain(placeId);
  expect(await idsFrom(alice, 'search_places', { p_query: NAME })).toEqual([placeId]);
  expect(await idsFrom(bob, 'nearby_places', HERE)).not.toContain(placeId);
  expect(await idsFrom(bob, 'search_places', { p_query: NAME, ...HERE })).toEqual([]);
});

test('책을 둔 장소는 기록과 함께 오고, 전에 고른 장소에 나온다', async () => {
  const edition = await alice.from('book_editions').insert({ source: 'user', title: '장소 시험 책' }).select('id').single();
  const entry = await alice.from('library_entries').insert({ edition_id: edition.data!.id, status: 'finished' }).select('id').single();
  expect((await alice.from('library_entries').update({ place_id: placeId }).eq('id', entry.data!.id)).error).toBeNull();
  const saved = await alice.from('library_entries').select('place:places(id, source, name, category, address)').eq('id', entry.data!.id).single();
  expect(saved.data).toEqual({ place: { id: placeId, source: 'user', name: NAME, category: null, address: null } });
  expect(await idsFrom(alice, 'recent_places', {})).toEqual([placeId]);
});

test('남이 만든 장소에는 책을 둘 수 없고, 좌표는 읽을 수 없다', async () => {
  const edition = await bob.from('book_editions').insert({ source: 'user', title: '밥의 책' }).select('id').single();
  expect((await bob.from('library_entries').insert({ edition_id: edition.data!.id, status: 'finished', place_id: placeId })).error?.code).toBe('42501');
  expect((await alice.from('places').select('location').eq('id', placeId)).error?.code).toBe('42501');
});
