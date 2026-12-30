begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email)
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid, 'user' || n || '@example.com' from generate_series(1, 3) n;
create function pg_temp.act_as(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.pin() returns uuid language sql as $$ select photo_entry_id from public.shared_places(29, 129, 31, 131) where name = '모의카페' $$;

insert into public.places (id, source, source_key, name, location) values
  ('cccccccc-0000-0000-0000-000000000001', 'shop', 'photo-1', '모의카페', 'SRID=4326;POINT(130 30)'),
  ('cccccccc-0000-0000-0000-000000000002', 'shop', 'photo-2', '모의서점', 'SRID=4326;POINT(130.01 30.01)');
insert into public.book_editions (id, source, title, created_by) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'user', '첫째 책', '00000000-0000-0000-0000-000000000001'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'user', '둘째 책', '00000000-0000-0000-0000-000000000002');
insert into public.library_entries (id, user_id, edition_id, status, place_id) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'finished', 'cccccccc-0000-0000-0000-000000000001'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002', 'finished', 'cccccccc-0000-0000-0000-000000000001');

set local role authenticated;
select pg_temp.act_as(1);
select lives_ok($$ insert into storage.objects (bucket_id, name) values
  ('book-photos', '00000000-0000-0000-0000-000000000001/bbbbbbbb-0000-0000-0000-000000000001/place.jpg'),
  ('book-photos', '00000000-0000-0000-0000-000000000001/bbbbbbbb-0000-0000-0000-000000000001/place-thumb.jpg') $$, '자기 책의 장소 사진과 핀에 넣을 작은 사진을 올릴 수 있다');
select throws_ok($$ insert into storage.objects (bucket_id, name) values
  ('book-photos', '00000000-0000-0000-0000-000000000001/bbbbbbbb-0000-0000-0000-000000000002/place.jpg') $$, '42501', null, '남의 책에는 장소 사진을 올릴 수 없다');

-- 장소 사진은 그 장소에 공개하는 동안에만 있다.
update public.library_entries set place_photo_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is(place_photo_at, null, '공개하지 않은 책에는 장소 사진이 붙지 않는다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.library_entries set shared_place_id = place_id where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is(pg_temp.pin(), null, '사진이 없는 장소는 권수만 보인다');
update public.library_entries set place_photo_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select isnt(place_photo_at, null, '공개한 책에는 장소 사진이 붙는다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000001';

select pg_temp.act_as(3);
select is(pg_temp.pin(), 'bbbbbbbb-0000-0000-0000-000000000001'::uuid, '지도에서 그 장소의 사진을 알 수 있다');
select is((select photo_entry_id from public.shared_place('cccccccc-0000-0000-0000-000000000001')), 'bbbbbbbb-0000-0000-0000-000000000001'::uuid, '장소 하나를 볼 때도 사진을 알 수 있다');
select is((select has_place_photo from public.place_books('cccccccc-0000-0000-0000-000000000001')), true, '책마다 장소 사진이 있는지 알려준다');
select results_eq($$ select public.shared_photos(array['bbbbbbbb-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002']::uuid[], 'place') $$,
  array['bbbbbbbb-0000-0000-0000-000000000001'::uuid], '공개한 장소 사진만 내줄 수 있다');
select is_empty($$ select public.shared_photos(array['bbbbbbbb-0000-0000-0000-000000000001']::uuid[], 'cover') $$, '장소 사진이 있어도 찍지 않은 표지는 내주지 않는다');
select is_empty($$ select public.shared_photos(array['bbbbbbbb-0000-0000-0000-000000000001']::uuid[], 'spine') $$, '책등 사진은 어떤 때에도 내주지 않는다');
select is_empty($$ select name from storage.objects where bucket_id = 'book-photos' and name like '%bbbbbbbb-0000%' $$, '공개한 장소 사진도 파일의 경로와 올린 시각은 볼 수 없다');
select is_empty($$ select key from (select jsonb_object_keys(to_jsonb(p)) as key from public.shared_places(29, 129, 31, 131) p) k where key ~ 'user|created|_at$' $$, '누가 언제 찍었는지는 내보내지 않는다');

-- 여러 장이면 가장 최근에 공개한 책의 사진을 고른다. 한 트랜잭션에서는 now()가 같으므로 시각을 직접 적는다.
reset role;
update public.library_entries set shared_place_id = place_id where id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.library_entries set place_photo_at = now(), shared_at = now() + interval '1 minute' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
set local role authenticated;
select pg_temp.act_as(3);
select is(pg_temp.pin(), 'bbbbbbbb-0000-0000-0000-000000000002'::uuid, '가장 최근에 공개한 책의 사진을 고른다');
select public.block_sharer('bbbbbbbb-0000-0000-0000-000000000002');
select is(pg_temp.pin(), 'bbbbbbbb-0000-0000-0000-000000000001'::uuid, '차단한 사람의 사진은 핀에 쓰지 않는다');
select is_empty($$ select public.shared_photos(array['bbbbbbbb-0000-0000-0000-000000000002']::uuid[], 'place') $$, '차단한 사람의 장소 사진은 받을 수 없다');
select public.report_shared_book('bbbbbbbb-0000-0000-0000-000000000001', 'privacy');
select is_empty($$ select public.shared_photos(array['bbbbbbbb-0000-0000-0000-000000000001']::uuid[], 'place') $$, '신고한 책의 장소 사진은 받을 수 없다');

-- 다른 장소에 전의 사진이 걸리지 않는다.
select pg_temp.act_as(1);
update public.library_entries set place_id = 'cccccccc-0000-0000-0000-000000000002', shared_place_id = 'cccccccc-0000-0000-0000-000000000002', place_photo_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select ok(shared_place_id = place_id and place_photo_at is null, '장소를 바꾸면 전의 장소 사진은 떨어진다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.library_entries set place_photo_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.library_entries set review = '고친 글', shared_place_id = place_id where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select isnt(place_photo_at, null, '같은 장소에 둔 채 기록만 고치면 사진이 남는다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.library_entries set shared_place_id = null where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is(place_photo_at, null, '공개를 그만두면 장소 사진도 떨어진다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.library_entries set shared_place_id = place_id where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.library_entries set place_photo_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.library_entries set status = 'want' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is(place_photo_at, null, '읽고 싶은 책으로 바꾸면 장소 사진도 떨어진다') from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000001';

reset role;
select ok(not has_function_privilege('anon', 'public.shared_photos(uuid[], text)', 'execute')
  and not has_function_privilege('anon', 'public.shared_places(double precision, double precision, double precision, double precision)', 'execute')
  and not has_function_privilege('anon', 'public.shared_place(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.place_books(uuid, integer)', 'execute'), '로그인하지 않으면 볼 수 없다');
select ok(has_function_privilege('authenticated', 'public.shared_photos(uuid[], text)', 'execute'), '로그인하면 볼 수 있다');
select ok(not has_table_privilege('authenticated', 'public.shared_entries', 'select'), '누구의 책인지 담긴 뷰는 여전히 볼 수 없다');

select * from finish();
rollback;
