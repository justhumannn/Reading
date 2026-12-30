begin;
create extension if not exists pgtap with schema extensions;
select plan(52);

insert into auth.users (id, email)
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid, 'user' || n || '@example.com' from generate_series(1, 5) n;
create function pg_temp.act_as(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.titles(p_place uuid) returns setof text language sql as $$ select title from public.place_books(p_place) $$;

-- 1번: 책을 놓는 사람. 바다 한가운데에 가게와 직접 만든 장소를 둔다.
insert into public.places (id, source, source_key, name, location, created_by) values
  ('cccccccc-0000-0000-0000-000000000001', 'shop', 'share-1', '모의카페', 'SRID=4326;POINT(130 30)', null),
  ('cccccccc-0000-0000-0000-000000000002', 'user', null, '1번의 벤치', 'SRID=4326;POINT(130.01 30.01)', '00000000-0000-0000-0000-000000000001');
insert into public.book_editions (id, source, title, created_by) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'user', '첫째 책', '00000000-0000-0000-0000-000000000001'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'user', '둘째 책', '00000000-0000-0000-0000-000000000001'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'user', '2번의 책', '00000000-0000-0000-0000-000000000002');
insert into public.library_entries (id, user_id, edition_id, status, place_id, review, rating) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'finished', 'cccccccc-0000-0000-0000-000000000001', '비밀 독후감', 5),
  ('bbbbbbbb-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 'reading', 'cccccccc-0000-0000-0000-000000000002', null, null),
  ('bbbbbbbb-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000003', 'finished', 'cccccccc-0000-0000-0000-000000000001', null, null);

select is(count(shared_place_id)::int, 0, '책은 처음에 공개되지 않는다') from public.library_entries where id::text like 'bbbbbbbb%';

set local role authenticated;
select pg_temp.act_as(2);
select is_empty($$ select * from public.shared_places(29, 129, 31, 131) $$, '공개한 책이 없는 장소는 지도에 나오지 않는다');
select is_empty($$ select pg_temp.titles('cccccccc-0000-0000-0000-000000000001') $$, '공개하지 않은 책은 장소에 나오지 않는다');

select pg_temp.act_as(1);
select lives_ok($$ update public.library_entries set shared_place_id = place_id where id in ('bbbbbbbb-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002') $$, '자기 책을 공개한다');
select throws_ok($$ update public.library_entries set hidden_at = null $$, '42501', null, '가려진 책을 스스로 되돌릴 수 없다');
select throws_ok($$ update public.library_entries set shared_at = now() + interval '1 year' $$, '42501', null, '공개한 시각을 꾸밀 수 없다');
select results_eq($$ select is_mine from public.place_books('cccccccc-0000-0000-0000-000000000001') $$, array[true], '내가 놓은 책을 알아볼 수 있다');

select pg_temp.act_as(2);
select results_eq($$ select name, lat, lng, book_count from public.shared_places(29, 129, 31, 131) order by name $$,
  $$ values ('1번의 벤치', 30.01::double precision, 130.01::double precision, 1), ('모의카페', 30::double precision, 130::double precision, 1) $$, '책이 놓인 장소를 지도에서 본다');
select results_eq($$ select name from public.shared_places(29, 129, 30.005, 131) $$, array['모의카페'], '보고 있는 네모 안의 장소만 나온다');
select throws_ok($$ select * from public.shared_places(31, 129, 29, 131) $$, '22023', null, '뒤집힌 네모는 거부한다');
select throws_ok($$ select * from public.shared_places(null, 129, 29, 131) $$, '22023', null, '빈 네모는 거부한다');
select results_eq($$ select name, book_count from public.shared_place('cccccccc-0000-0000-0000-000000000002') $$, $$ values ('1번의 벤치', 1) $$, '장소 하나를 본다');
select results_eq($$ select title, is_mine from public.place_books('cccccccc-0000-0000-0000-000000000001') $$, $$ values ('첫째 책', false) $$, '장소에 놓인 책을 본다');
select is_empty($$ select key from (select jsonb_object_keys(to_jsonb(b)) as key from public.place_books('cccccccc-0000-0000-0000-000000000001') b) k
  where key ~ 'user|created|review|rating|_on$|_at$' $$, '누가 언제 읽었는지와 독후감은 내보내지 않는다');
select is_empty($$ select id from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000001' $$, '공개한 책이라도 기록은 볼 수 없다');
select is_empty($$ select id from public.places where source = 'user' $$, '공개된 장소라도 표에서 바로 읽을 수는 없다');
select throws_ok($$ select * from public.shared_entries $$, '42501', null, '누구의 책인지 담긴 뷰는 볼 수 없다');
select throws_ok($$ insert into public.library_entries (edition_id, status, place_id) values ('aaaaaaaa-0000-0000-0000-000000000003', 'finished', 'cccccccc-0000-0000-0000-000000000002') $$, '42501', null, '공개된 장소라도 남이 만든 곳에는 책을 둘 수 없다');

-- 표지 사진
select is(exists (select public.shared_photos(array['bbbbbbbb-0000-0000-0000-000000000001']::uuid[], 'cover')), false, '사진이 없는 책은 표지를 내주지 않는다');
select pg_temp.act_as(1);
insert into storage.objects (bucket_id, name) values
  ('book-photos', '00000000-0000-0000-0000-000000000001/bbbbbbbb-0000-0000-0000-000000000001/cover.jpg');
update public.library_entries set cover_photo_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select pg_temp.act_as(2);
select is(exists (select public.shared_photos(array['bbbbbbbb-0000-0000-0000-000000000001']::uuid[], 'cover')), true, '공개한 책의 표지는 내줄 수 있다');
select is(exists (select public.shared_photos(array['bbbbbbbb-0000-0000-0000-000000000003']::uuid[], 'cover')), false, '공개하지 않은 책의 표지는 내주지 않는다');
select is((select has_cover from public.place_books('cccccccc-0000-0000-0000-000000000001')), true, '찍은 표지가 있는지 알려준다');
select is_empty($$ select name from storage.objects where bucket_id = 'book-photos' and name like '%bbbbbbbb-0000%' $$, '공개한 책이라도 사진 파일의 경로와 올린 시각은 볼 수 없다');

-- 공개가 저절로 풀리는 때
select pg_temp.act_as(1);
update public.library_entries set place_id = null where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select ok(shared_place_id is null and shared_at is null, '장소를 지우면 공개도 풀린다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.library_entries set place_id = 'cccccccc-0000-0000-0000-000000000002', shared_place_id = 'cccccccc-0000-0000-0000-000000000002' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.library_entries set status = 'want' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select ok(shared_place_id is null, '읽고 싶은 책으로 바꾸면 공개도 풀린다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.library_entries set status = 'owned', shared_place_id = place_id where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select ok(shared_place_id is null, '갖고만 있는 책은 공개할 수 없다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.library_entries set status = 'finished', shared_place_id = place_id where id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.library_entries set place_id = 'cccccccc-0000-0000-0000-000000000001' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select ok(shared_place_id is null, '장소만 바꾸면 새 장소가 몰래 공개되지 않는다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.library_entries set shared_place_id = place_id where id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.library_entries set place_id = 'cccccccc-0000-0000-0000-000000000002', shared_place_id = 'cccccccc-0000-0000-0000-000000000002' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select ok(shared_place_id = place_id, '장소를 바꾸면서 다시 공개를 고르면 공개된다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000002';

select throws_ok($$ update public.library_entries set place_id = null, shared_place_id = 'cccccccc-0000-0000-0000-000000000009', hidden_at = null $$, '42501', null, '공개와 함께 적어도 가려진 표시는 건드릴 수 없다');

-- 신고
select throws_ok($$ select public.report_shared_book('bbbbbbbb-0000-0000-0000-000000000001', 'other') $$, 'P0002', null, '자기 책은 신고할 수 없다');
select pg_temp.act_as(2);
select throws_ok($$ select public.report_shared_book('bbbbbbbb-0000-0000-0000-000000000009', 'other') $$, 'P0002', null, '없는 책은 신고할 수 없다');
select throws_ok($$ select public.report_shared_book('bbbbbbbb-0000-0000-0000-000000000001', 'nonsense') $$, '22P02', null, '정해진 까닭만 받는다');
select throws_ok($$ select public.report_shared_book('bbbbbbbb-0000-0000-0000-000000000001', null) $$, '22023', null, '까닭이 없는 신고는 누구의 책인지 담긴 오류를 내기 전에 거부한다');
select lives_ok($$ select public.report_shared_book('bbbbbbbb-0000-0000-0000-000000000001', 'cover') $$, '남의 책을 신고한다');
select lives_ok($$ select public.report_shared_book('bbbbbbbb-0000-0000-0000-000000000001', 'text') $$, '다시 신고해도 오류가 나지 않는다');
select is_empty($$ select pg_temp.titles('cccccccc-0000-0000-0000-000000000001') $$, '신고한 책은 나에게 바로 보이지 않는다');
select throws_ok($$ select * from public.content_reports $$, '42501', null, '신고 내용은 볼 수 없다');
select pg_temp.act_as(3);
select public.report_shared_book('bbbbbbbb-0000-0000-0000-000000000001', 'privacy');
select pg_temp.act_as(5);
select results_eq($$ select pg_temp.titles('cccccccc-0000-0000-0000-000000000001') $$, array['첫째 책'], '두 사람이 신고해도 남에게는 보인다');
select pg_temp.act_as(4);
select public.report_shared_book('bbbbbbbb-0000-0000-0000-000000000001', 'cover');
select pg_temp.act_as(5);
select is_empty($$ select pg_temp.titles('cccccccc-0000-0000-0000-000000000001') $$, '세 사람이 신고하면 모두에게 가려진다');
select is(exists (select public.shared_photos(array['bbbbbbbb-0000-0000-0000-000000000001']::uuid[], 'cover')), false, '가려진 책은 표지도 내주지 않는다');
select pg_temp.act_as(1);
update public.library_entries set shared_place_id = null where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.library_entries set shared_place_id = place_id where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select isnt((select hidden_at from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000001'), null, '다시 공개해도 가려진 채로 남는다');

-- 차단
select pg_temp.act_as(2);
select lives_ok($$ select public.block_sharer('bbbbbbbb-0000-0000-0000-000000000001') $$, '신고한 책이 가려졌어도 놓은 사람을 차단할 수 있다');
select is_empty($$ select * from public.shared_places(29, 129, 31, 131) $$, '차단한 사람의 책은 어느 장소에서도 보이지 않는다');
select is(public.count_blocked_sharers(), 1, '차단한 사람의 수를 알려준다');
select public.unblock_all_sharers();
select results_eq($$ select name from public.shared_places(29, 129, 31, 131) $$, array['1번의 벤치'], '차단을 풀면 다시 보인다');

reset role;
select ok(not has_function_privilege('anon', 'public.shared_places(double precision, double precision, double precision, double precision)', 'execute')
  and not has_function_privilege('anon', 'public.place_books(uuid, integer)', 'execute')
  and not has_function_privilege('anon', 'public.shared_photos(uuid[], text)', 'execute'), '로그인하지 않으면 볼 수 없다');
delete from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is((select count(*)::int from public.content_reports where entry_id is null and snapshot like '%첫째 책%모의카페%'), 3, '책을 지워도 신고 기록은 남는다');


-- 책을 지웠다 다시 담아 신고를 피하지 못한다.
insert into public.library_entries (id, user_id, edition_id, status, place_id) values
  ('bbbbbbbb-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 'finished', 'cccccccc-0000-0000-0000-000000000001')
  on conflict (user_id, edition_id) do update set id = excluded.id, place_id = excluded.place_id, status = excluded.status, shared_place_id = null;
set local role authenticated;
select pg_temp.act_as(1);
update public.library_entries set shared_place_id = place_id where id = 'bbbbbbbb-0000-0000-0000-000000000004';
select isnt(hidden_at, null, '신고된 책을 지우고 새로 공개하면 살펴볼 때까지 가려진다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000004';
reset role;
update public.content_reports set reviewed_at = now() where reporter_id = '00000000-0000-0000-0000-000000000004';
update public.library_entries set hidden_at = null, shared_place_id = null where id = 'bbbbbbbb-0000-0000-0000-000000000004';
update public.library_entries set shared_place_id = place_id where id = 'bbbbbbbb-0000-0000-0000-000000000004';
select is(hidden_at, null, '살펴본 신고는 세지 않는다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000004';
set local role authenticated;
select pg_temp.act_as(2);
select public.report_shared_book('bbbbbbbb-0000-0000-0000-000000000004', 'cover');
select pg_temp.act_as(5);
select results_eq($$ select pg_temp.titles('cccccccc-0000-0000-0000-000000000001') $$, array['둘째 책'], '같은 사람이 다시 신고해도 한 사람으로 센다');
select public.report_shared_book('bbbbbbbb-0000-0000-0000-000000000004', 'cover');
reset role;
select isnt(hidden_at, null, '지운 책의 신고까지 더해 세 사람이면 가려진다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000004';

-- 하루 신고 한도
insert into public.content_reports (reported_user_id, reporter_id, reason, snapshot)
  select '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'other', '채우기' from generate_series(1, 30);
update public.library_entries set shared_place_id = place_id where id = 'bbbbbbbb-0000-0000-0000-000000000003';
set local role authenticated;
select pg_temp.act_as(3);
select throws_ok($$ select public.report_shared_book('bbbbbbbb-0000-0000-0000-000000000003', 'other') $$, '54000', null, '하루에 30번까지만 신고한다');

select * from finish();
rollback;
