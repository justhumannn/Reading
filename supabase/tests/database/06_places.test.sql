begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com');
insert into public.book_editions (id, source, source_item_id) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'yes24', 'place-1'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'yes24', 'place-2');

-- 실제 데이터와 섞이지 않도록 바다 한가운데에 가게를 둔다. 위도 0.001도는 약 111m다.
set local role service_role;
select is(public.import_places('shop', '2026-12-01', '[
  {"key":"t1","name":"모의커피 한바다점","category":"카페","address":"모의특별시 한바다로 1","lat":30.0001,"lng":130},
  {"key":"t2","name":"모의커피 먼바다점","category":"카페","address":"모의특별시 먼바다로 2","lat":30.002,"lng":130},
  {"key":"t3","name":"모의 책방 100%_\"OR\"","category":"서점","address":"모의특별시 한바다로 3","lat":30.1,"lng":130}
]'), 3, '장소를 한꺼번에 넣는다');
select is(public.import_places('shop', '2026-12-02', '[
  {"key":"t1","name":"모의커피 새바다점","category":"카페","address":"모의특별시 한바다로 1","lat":30.0001,"lng":130}
]'), 1, '같은 번호는 새 정보로 고친다');
select is((select count(*)::int from public.places where source_key in ('t1', 't2', 't3')), 3, '다시 넣어도 늘어나지 않는다');
select throws_ok($$ select public.import_places('user', now(), '[]') $$, '22023', null, '사용자 장소는 가져오기로 만들 수 없다');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select results_eq($$ select name from public.nearby_places(30, 130) $$, array['모의커피 새바다점', '모의커피 먼바다점'], '가까운 곳부터 500m 안의 장소를 보여준다');
select is((select distance_m from public.nearby_places(30, 130) limit 1), 11, '거리를 미터로 알려준다');
select is_empty($$ select * from public.nearby_places(31, 131) $$, '주변에 없으면 비어 있다');
select throws_ok($$ select * from public.nearby_places(91, 130) $$, '22023', null, '지구에 없는 위치는 거부한다');
select results_eq($$ select name from public.search_places('모의커피 새바다') $$, array['모의커피 새바다점'], '여러 낱말이 모두 들어 있는 곳을 찾는다');
select results_eq($$ select name from public.search_places('모의책방') $$, array['모의 책방 100%_"OR"'], '띄어쓰기가 달라도 찾는다');
select results_eq($$ select name from public.search_places('한바다로 커피') $$, array['모의커피 새바다점'], '주소로도 찾는다');
select results_eq($$ select name from public.search_places('모의특별시 모의커피', 30.002, 130) $$, array['모의커피 먼바다점', '모의커피 새바다점'], '위치를 알면 가까운 곳부터 보여준다');
select is_empty($$ select * from public.search_places('  "" \ ( ') $$, '기호만 적으면 아무것도 찾지 않는다');
select lives_ok($$ select * from public.search_places('모의 OR -책방 "(') $$, '검색 문법에 쓰는 글자를 적어도 오류가 나지 않는다');

select lives_ok($$ select * from public.create_place('  우리 집  ', 30.0002, 130) $$, '직접 장소를 만든다');
select is((select name from public.places where source = 'user'), '우리 집', '이름 앞뒤의 빈칸은 뺀다');
select ok((select count(*) = 1 from public.nearby_places(30, 130) where name = '우리 집'), '내가 만든 장소가 주변에 나온다');
select throws_ok($$ select * from public.create_place(' ', 30, 130) $$, '23514', null, '이름 없는 장소는 만들 수 없다');
select throws_ok($$ insert into public.places (source, name, location) values ('user', '몰래', 'SRID=4326;POINT(130 30)') $$, '42501', null, '표에 직접 쓸 수 없다');
select throws_ok($$ select location from public.places $$, '42501', null, '장소의 좌표는 바로 읽을 수 없다');
select throws_ok($$ select public.import_places('shop', now(), '[]') $$, '42501', null, '사용자는 가져오기를 할 수 없다');

insert into public.library_entries (edition_id, status, place_id)
  select 'aaaaaaaa-0000-0000-0000-000000000001', 'finished', id from public.places where source = 'user';
select results_eq($$ select name from public.recent_places() $$, array['우리 집'], '전에 고른 장소를 보여준다');

create temporary table alice_place on commit drop as select id from public.places where source = 'user';
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$ select id from public.places where source = 'user' $$, '남이 만든 장소는 보이지 않는다');
select is_empty($$ select * from public.search_places('우리 집', 30, 130) where source = 'user' $$, '남이 만든 장소는 검색되지 않는다');
select throws_ok($$ insert into public.library_entries (edition_id, status, place_id)
  select 'aaaaaaaa-0000-0000-0000-000000000002', 'finished', id from alice_place $$, '42501', null, '남이 만든 장소에 책을 둘 수 없다');

-- 새 파일에 없는 가게: 책이 놓인 곳은 닫힌 곳으로 남기고, 나머지는 지운다.
insert into public.library_entries (edition_id, status, place_id)
  select 'aaaaaaaa-0000-0000-0000-000000000002', 'finished', id from public.places where name = '모의커피 먼바다점';
reset role;
delete from public.places p where p.source = 'shop' and p.source_key not in ('t1', 't2', 't3');
set local role service_role;
select throws_ok($$ select public.remove_missing_places('shop', '2027-01-01') $$, '22023', null, '파일이 절반도 채우지 못하면 지우지 않는다');
select public.import_places('shop', '2027-01-01', '[
  {"key":"t1","name":"모의커피 새바다점","category":"카페","address":"모의특별시 한바다로 1","lat":30.0001,"lng":130},
  {"key":"t4","name":"모의 새가게","category":"카페","address":"모의특별시 한바다로 4","lat":30.2,"lng":130}
]');
select public.remove_missing_places('shop', '2027-01-01');
select results_eq($$ select source_key, is_closed from public.places where source_key like 't_' order by 1 $$,
  $$ values ('t1', false), ('t2', true), ('t4', false) $$, '책이 놓인 가게는 닫힌 곳으로 남긴다');
set local role authenticated;
select is_empty($$ select name from public.search_places('먼바다점') $$, '닫힌 곳은 새로 고를 수 없다');

select * from finish();
rollback;
