begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

insert into auth.users (id, email)
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid, 'user' || n || '@example.com' from generate_series(1, 2) n;
create function pg_temp.act_as(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true);
$$;

-- 동의
set local role authenticated;
select pg_temp.act_as(1);
select is_empty($$ select * from public.consents $$, '처음에는 아무것도 동의하지 않은 상태다');
select lives_ok($$ select public.give_consent('terms', '2027-01-01') $$, '이용약관에 동의한다');
select lives_ok($$ select public.give_consent('location', '2027-01-01') $$, '위치기반서비스 이용약관에 동의한다');
select results_eq($$ select document::text, version from public.consents order by document $$,
  $$ values ('location', '2027-01-01'), ('terms', '2027-01-01') $$, '무엇에 동의했는지 본다');
select lives_ok($$ select public.give_consent('terms', '2027-06-01') $$, '바뀐 약관에 다시 동의한다');
select results_eq($$ select version from public.consents where document = 'terms' $$, array['2027-06-01'], '새 판의 동의만 남는다');
select throws_ok($$ select public.give_consent('terms', '최신') $$, '23514', null, '판은 날짜로만 적는다');
select throws_ok($$ select public.give_consent(null, '2027-01-01') $$, '23502', null, '무엇에 동의하는지 빠지면 거부한다');
select throws_ok($$ insert into public.consents (user_id, document, version) values ('00000000-0000-0000-0000-000000000002', 'terms', '2027-01-01') $$, '42501', null, '남 대신 동의할 수 없다');
select throws_ok($$ update public.consents set agreed_at = now() - interval '1 year' $$, '42501', null, '동의한 시각을 꾸밀 수 없다');

select pg_temp.act_as(2);
select is_empty($$ select * from public.consents $$, '남의 동의는 볼 수 없다');
delete from public.consents;
select pg_temp.act_as(1);
select is((select count(*)::int from public.consents), 2, '남의 동의는 지워지지 않는다');
delete from public.consents;
select results_eq($$ select document::text from public.consents $$, array['terms'], '위치 동의만 거둘 수 있다');
reset role;

-- 공개할 때 거르는 낱말
insert into public.blocked_words (word) values ('나쁜말');
insert into public.places (id, source, source_key, name, location, created_by) values
  ('cccccccc-0000-0000-0000-000000000001', 'shop', 'word-1', '모의카페', 'SRID=4326;POINT(130 30)', null),
  ('cccccccc-0000-0000-0000-000000000002', 'user', null, '나쁜말 벤치', 'SRID=4326;POINT(130 30)', '00000000-0000-0000-0000-000000000001'),
  ('cccccccc-0000-0000-0000-000000000003', 'shop', 'word-3', '나쁜말상회', 'SRID=4326;POINT(130 30)', null);
insert into public.book_editions (id, source, title, author, created_by) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'user', '평범한 책', '아무개', '00000000-0000-0000-0000-000000000001'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'user', '이런 나.쁜.말 책', '아무개', '00000000-0000-0000-0000-000000000001'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'user', '나쁜말 모음', null, '00000000-0000-0000-0000-000000000001');
insert into public.library_entries (id, user_id, edition_id, status, place_id) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'finished', 'cccccccc-0000-0000-0000-000000000001'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 'finished', 'cccccccc-0000-0000-0000-000000000001');

select is(public.has_blocked_word('Fuck You'), true, '대문자로 써도 찾는다');
select is(public.has_blocked_word('개' || chr(12644) || '새' || chr(4447) || '끼'), true, '보이지 않는 한글 채움 문자를 끼워도 찾는다');
select is(public.has_blocked_word('다시 발견하는 시발점'), false, '낱말 사이를 붙여 엉뚱한 말을 만들지 않는다');
select is(public.has_blocked_word(null), false, '빈 글에는 없다');

set local role authenticated;
select pg_temp.act_as(1);
select throws_ok($$ select * from public.blocked_words $$, '42501', null, '거르는 낱말은 볼 수 없다');
select throws_ok($$ select public.has_blocked_word('아무 말') $$, '42501', null, '거르는 낱말을 하나씩 떠볼 수 없다');
select throws_ok($$ update public.library_entries set shared_place_id = place_id where id = 'bbbbbbbb-0000-0000-0000-000000000002' $$, 'RD001', null, '나쁜 말이 적힌 책은 공개할 수 없다');
select lives_ok($$ update public.library_entries set review = '나쁜말', rating = 3 where id = 'bbbbbbbb-0000-0000-0000-000000000002' $$, '나만 보는 기록은 거르지 않는다');
select throws_ok($$ update public.library_entries set place_id = 'cccccccc-0000-0000-0000-000000000002', shared_place_id = 'cccccccc-0000-0000-0000-000000000002' where id = 'bbbbbbbb-0000-0000-0000-000000000001' $$, 'RD001', null, '나쁜 말로 만든 장소에는 공개할 수 없다');
select lives_ok($$ update public.library_entries set place_id = 'cccccccc-0000-0000-0000-000000000003', shared_place_id = 'cccccccc-0000-0000-0000-000000000003' where id = 'bbbbbbbb-0000-0000-0000-000000000001' $$, '공공데이터에 있는 가게 이름은 거르지 않는다');
select throws_ok($$ update public.book_editions set title = '나쁜말' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$, 'RD001', null, '공개한 뒤에 나쁜 말로 고칠 수 없다');
select throws_ok($$ update public.library_entries set edition_id = 'aaaaaaaa-0000-0000-0000-000000000003' where id = 'bbbbbbbb-0000-0000-0000-000000000001' $$, 'RD001', null, '공개한 채 나쁜 말이 적힌 책으로 바꿀 수 없다');
select lives_ok($$ update public.book_editions set title = '나쁜말' where id = 'aaaaaaaa-0000-0000-0000-000000000002' $$, '공개하지 않은 책은 거르지 않는다');

-- 계정을 지울 때 함께 지울 사진
select throws_ok($$ select * from public.user_photo_paths('00000000-0000-0000-0000-000000000001') $$, '42501', null, '사진 목록은 앱에서 볼 수 없다');
reset role;
insert into storage.objects (bucket_id, name) values
  ('book-photos', '00000000-0000-0000-0000-000000000001/bbbbbbbb-0000-0000-0000-000000000001/cover.jpg'),
  ('book-photos', '00000000-0000-0000-0000-000000000002/bbbbbbbb-0000-0000-0000-000000000009/cover.jpg');
set local role service_role;
select results_eq($$ select * from public.user_photo_paths('00000000-0000-0000-0000-000000000001') $$,
  array['00000000-0000-0000-0000-000000000001/bbbbbbbb-0000-0000-0000-000000000001/cover.jpg'], '그 사람의 사진만 찾는다');
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-000000000001';
select is_empty($$ select 1 from public.consents where user_id = '00000000-0000-0000-0000-000000000001' $$, '계정을 지우면 동의 기록도 지워진다');

select * from finish();
rollback;
