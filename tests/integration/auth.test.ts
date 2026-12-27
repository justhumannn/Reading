import { newClient, RESEND_INTERVAL_MS, signIn, uniqueEmail, wait } from './helpers';

test('메일로 받은 코드로 가입·로그인하고 프로필이 생긴다', async () => {
  const { client, mail } = await signIn(uniqueEmail('reader'));
  expect(mail.Subject).toBe('독서 기록 로그인 코드');
  expect(mail.HTML).not.toContain('href');
  const { data, error } = await client.from('profiles').select('id, nickname');
  expect(error).toBeNull();
  expect(data).toEqual([{ id: expect.any(String), nickname: null }]);
});

test('틀린 코드로는 로그인할 수 없다', async () => {
  const email = uniqueEmail('wrong');
  const client = newClient();
  expect((await client.auth.signInWithOtp({ email })).error).toBeNull();
  const { data, error } = await client.auth.verifyOtp({ email, token: '000000', type: 'email' });
  expect(error?.code).toBe('otp_expired');
  expect(data.session).toBeNull();
});

test('한 사람이 담은 책과 직접 만든 판본은 다른 사람과 비로그인 사용자에게 보이지 않는다', async () => {
  const [alice, bob] = await Promise.all([signIn(uniqueEmail('alice')), signIn(uniqueEmail('bob'))]);
  const edition = await alice.client.from('book_editions')
    .insert({ source: 'user', isbn13: '9788936434120', edition_label: '교보문고 리커버' }).select('id').single();
  expect(edition.error).toBeNull();
  const entry = await alice.client.from('library_entries')
    .insert({ edition_id: edition.data!.id, status: 'finished', rating: 4.5, review: '비밀 독후감' }).select('id').single();
  expect(entry.error).toBeNull();

  expect((await alice.client.from('library_entries').select('review')).data).toEqual([{ review: '비밀 독후감' }]);
  expect((await bob.client.from('library_entries').select('review')).data).toEqual([]);
  expect((await bob.client.from('book_editions').select('id').eq('id', edition.data!.id)).data).toEqual([]);
  expect((await newClient().from('library_entries').select('review')).error?.code).toBe('42501');
});

test('남의 이메일로 비밀번호 계정을 미리 만들어 두어도 그 계정에 들어갈 수 없다', async () => {
  const email = uniqueEmail('victim');
  const password = 'attacker-password-1';
  const attacker = newClient();
  const signedUp = await attacker.auth.signUp({ email, password });
  expect(signedUp.error).toBeNull();
  expect(signedUp.data.session).toBeNull();

  await wait(RESEND_INTERVAL_MS);
  await signIn(email);

  const { data, error } = await newClient().auth.signInWithPassword({ email, password });
  expect(error?.code).toBe('invalid_credentials');
  expect(data.session).toBeNull();
});

test('로그인한 뒤 비밀번호를 설정해도 비밀번호로는 로그인할 수 없다', async () => {
  const email = uniqueEmail('password');
  const { client } = await signIn(email);
  await client.auth.updateUser({ password: 'my-password-123' });
  const { error } = await newClient().auth.signInWithPassword({ email, password: 'my-password-123' });
  expect(error?.code).toBe('invalid_credentials');
});
