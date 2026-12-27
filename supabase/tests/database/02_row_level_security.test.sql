begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com');

insert into public.book_editions (id, isbn13, source, source_item_id, created_by) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '9788936434120', 'yes24', '1001', null),
  ('aaaaaaaa-0000-0000-0000-000000000002', '9788936434120', 'user', null, '11111111-1111-1111-1111-111111111111');

insert into public.library_entries (id, user_id, edition_id, status, review) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-000000000001', 'finished', 'alice의 독후감');

select ok(
  (select bool_and(relrowsecurity) from pg_class
   where relnamespace = 'public'::regnamespace and relkind = 'r'),
  '모든 공개 스키마 테이블에 RLS가 켜져 있다');

-- 로그인하지 않은 사용자
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, '비로그인: 프로필 접근 불가');
select throws_ok('select * from public.library_entries', '42501', null, '비로그인: 서재 접근 불가');
select throws_ok('select * from public.book_editions', '42501', null, '비로그인: 판본 접근 불가');
reset role;

-- 다른 사용자(bob)
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is((select count(*)::int from public.library_entries), 0, 'bob은 alice의 서재를 볼 수 없다');
select is((select array_agg(id) from public.profiles), array['22222222-2222-2222-2222-222222222222'::uuid],
  'bob은 자기 프로필만 본다');
select is((select array_agg(id) from public.book_editions where id::text like 'aaaaaaaa-0000-%' or source = 'user'), array['aaaaaaaa-0000-0000-0000-000000000001'::uuid],
  'bob은 공용 판본만 보고 alice의 판본은 볼 수 없다');

select is_empty($$ update public.library_entries set review = '변조' returning id $$, 'bob은 alice의 기록을 고칠 수 없다');
select is_empty($$ delete from public.library_entries returning id $$, 'bob은 alice의 기록을 지울 수 없다');
select is_empty($$ update public.book_editions set edition_label = '변조' returning id $$, 'bob은 공용 판본을 고칠 수 없다');
select is_empty($$ delete from public.book_editions returning id $$, 'bob은 공용 판본을 지울 수 없다');

select throws_ok($$
  insert into public.library_entries (user_id, edition_id, status) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', 'want')
$$, '42501', null, 'bob은 alice 이름으로 기록할 수 없다');

select throws_ok($$
  insert into public.library_entries (user_id, edition_id, status) values
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000002', 'want')
$$, '42501', null, 'bob은 alice의 비공개 판본을 서재에 담을 수 없다');

select throws_ok($$
  insert into public.book_editions (isbn13, source, source_item_id) values ('9788936434120', 'yes24', '9999')
$$, '42501', null, '사용자는 서점 판본을 만들 수 없다');

select throws_ok($$
  insert into public.book_editions (isbn13, source, created_by)
  values ('9788936434120', 'user', '11111111-1111-1111-1111-111111111111')
$$, '42501', null, 'bob은 alice 이름으로 판본을 만들 수 없다');

select lives_ok($$
  insert into public.library_entries (edition_id, status) values ('aaaaaaaa-0000-0000-0000-000000000001', 'want')
$$, 'bob은 자기 서재에 책을 담을 수 있다');

select throws_ok($$
  update public.library_entries set user_id = '11111111-1111-1111-1111-111111111111'
$$, '42501', null, 'bob은 기록의 주인을 바꿀 수 없다');

select throws_ok($$
  update public.library_entries set edition_id = 'aaaaaaaa-0000-0000-0000-000000000002'
$$, '42501', null, 'bob은 기록을 alice의 비공개 판본으로 바꿀 수 없다');

select lives_ok($$ update public.profiles set nickname = '밥의서재' $$, '자기 닉네임을 바꿀 수 있다');
select throws_ok($$ update public.profiles set nickname = ' ' $$, '23514', null, '빈 닉네임은 거부한다');
reset role;

-- 본인(alice)
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select review from public.library_entries), 'alice의 독후감', 'alice는 자기 기록을 본다');
select is((select count(*)::int from public.book_editions where id::text like 'aaaaaaaa-0000-%' or source = 'user'), 2, 'alice는 공용 판본과 자기 판본을 본다');
reset role;

select * from finish();
rollback;
