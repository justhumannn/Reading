// 로컬 Supabase와 서버 함수(npm run functions:serve)가 켜져 있어야 한다.
import type { SupabaseClient } from '@supabase/supabase-js';

import { signIn, uniqueEmail } from './helpers';

const VERSION = '2027-01-01';

/** 직접 등록한 책 한 권과 표지 사진을 가진 사람. */
async function makeReader(name: string) {
  const { client } = await signIn(uniqueEmail(name));
  const userId = (await client.auth.getUser()).data.user!.id;
  const edition = await client.from('book_editions').insert({ source: 'user', title: `${name}의 책` }).select('id').single();
  const entry = await client.from('library_entries').insert({ edition_id: edition.data!.id, status: 'finished' }).select('id').single();
  const photoPath = `${userId}/${entry.data!.id}/cover.jpg`;
  const uploaded = await client.storage.from('book-photos').upload(photoPath, new Uint8Array(100).fill(1), { contentType: 'image/jpeg' });
  expect(uploaded.error).toBeNull();
  return { client, photoPath };
}
const photoExists = async (client: SupabaseClient, path: string) => (await client.storage.from('book-photos').download(path)).error === null;
const deleteAccount = (client: SupabaseClient) => client.functions.invoke('delete-account', { method: 'POST' });

test('동의한 판을 저장하고, 위치 동의만 거둔다', async () => {
  const { client } = await signIn(uniqueEmail('consent'));
  expect((await client.rpc('record_location_use', { p_purpose: 'map' })).error?.code).toBe('RD002');
  for (const document of ['terms', 'location']) expect((await client.rpc('give_consent', { p_document: document, p_version: VERSION })).error).toBeNull();
  expect((await client.rpc('record_location_use', { p_purpose: 'map' })).error).toBeNull();
  expect((await client.from('consents').delete().eq('document', 'location')).error).toBeNull();
  expect((await client.from('consents').select('document, version')).data).toEqual([{ document: 'terms', version: VERSION }]);
  expect((await client.from('location_uses').select('purpose')).data).toEqual([]);
  await deleteAccount(client);
});

test('계정을 지우면 사진과 기록이 사라지고, 남의 것은 그대로다', async () => {
  const [leaver, stayer] = await Promise.all([makeReader('leaver'), makeReader('stayer')]);
  expect(await photoExists(leaver.client, leaver.photoPath)).toBe(true);

  const { data, error } = await deleteAccount(leaver.client);
  expect(error).toBeNull();
  expect(data).toEqual({ success: true, data: null, error: null });

  // 토큰은 한동안 유효하므로, 지운 뒤에 그 토큰으로 아무것도 할 수 없는지 본다.
  expect(await photoExists(leaver.client, leaver.photoPath)).toBe(false);
  expect((await leaver.client.from('library_entries').select('id')).data).toEqual([]);
  expect((await leaver.client.auth.refreshSession()).error).not.toBeNull();
  expect((await leaver.client.rpc('give_consent', { p_document: 'terms', p_version: VERSION })).error).not.toBeNull();
  expect((await deleteAccount(leaver.client)).error?.context.status).toBe(410);

  expect(await photoExists(stayer.client, stayer.photoPath)).toBe(true);
  expect((await stayer.client.from('library_entries').select('id')).data).toHaveLength(1);
  await deleteAccount(stayer.client);
});

test('로그인하지 않으면 계정을 지울 수 없다', async () => {
  const url = `${process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321'}/functions/v1/delete-account`;
  expect((await fetch(url, { method: 'POST' })).status).toBe(401);
  expect((await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer nonsense' } })).status).toBe(401);
});
