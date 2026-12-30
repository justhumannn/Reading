begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com');
insert into public.book_editions (id, source, source_item_id) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'yes24', 'days-1'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'yes24', 'days-2');
insert into public.library_entries (id, user_id, edition_id, status, total_pages) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', 'want', 320),
  ('bbbbbbbb-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'want', 200);

-- 남은 날을 비워, 다음 저장이 새로 남기는지 본다.
create function pg_temp.forget_days() returns void language sql security definer as $$ delete from public.reading_days $$;
create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'Asia/Seoul')::date $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

update public.library_entries set status = 'reading' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is_empty($$ select read_on from public.reading_days $$, '쪽수 없이 읽기 시작만 하면 남기지 않는다');

update public.library_entries set current_page = 50 where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select results_eq($$ select entry_id, read_on from public.reading_days $$,
  $$ select 'bbbbbbbb-0000-0000-0000-000000000001'::uuid, pg_temp.today() $$, '쪽수를 올리면 오늘 읽은 것으로 남긴다');
select ok((select recorded_at = now() from public.reading_days), '저장한 시각을 남긴다');

select lives_ok($$ update public.library_entries set current_page = 60 where id = 'bbbbbbbb-0000-0000-0000-000000000001' $$, '하루에 여러 번 저장할 수 있다');
select is((select count(*)::int from public.reading_days), 1, '하루에 한 번만 남긴다');

select pg_temp.forget_days();
update public.library_entries set review = '좋다', current_page = 60 where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is_empty($$ select read_on from public.reading_days $$, '독후감만 고친 날은 남기지 않는다');
update public.library_entries set current_page = 40 where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is_empty($$ select read_on from public.reading_days $$, '쪽수를 줄여 바로잡은 날은 남기지 않는다');

update public.library_entries set status = 'finished', current_page = 320, finished_on = '2020-01-01' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is_empty($$ select read_on from public.reading_days $$, '예전에 다 읽은 책을 정리한 날은 남기지 않는다');
update public.library_entries set total_pages = 330, current_page = 330 where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is_empty($$ select read_on from public.reading_days $$, '다 읽은 책의 전체 쪽수를 고친 날은 남기지 않는다');
update public.library_entries set finished_on = pg_temp.today() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is((select count(*)::int from public.reading_days), 1, '완독으로 담은 책의 다 읽은 날을 오늘로 적으면 남긴다');
select pg_temp.forget_days();
update public.library_entries set review = '아주 좋다', finished_on = pg_temp.today() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is_empty($$ select read_on from public.reading_days $$, '오늘 다 읽은 책의 독후감을 고쳐도 새로 남기지 않는다');

update public.library_entries set status = 'reading', finished_on = null where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is_empty($$ select read_on from public.reading_days $$, '상태만 되돌린 날은 남기지 않는다');
update public.library_entries set status = 'finished', finished_on = pg_temp.today() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is((select count(*)::int from public.reading_days), 1, '오늘 다 읽었으면 쪽수가 그대로여도 남긴다');

select pg_temp.forget_days();
update public.library_entries set status = 'reading', finished_on = null, current_page = 10 where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is((select count(*)::int from public.reading_days), 1, '다 읽은 책을 처음부터 다시 읽으면 남긴다');

select throws_ok($$ insert into public.reading_days (user_id, entry_id, read_on) values
  ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000002', '2020-01-01') $$, '42501', null, '읽은 날을 직접 적을 수 없다');
select throws_ok($$ update public.reading_days set read_on = '2020-01-01' $$, '42501', null, '읽은 날을 직접 고칠 수 없다');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$ select read_on from public.reading_days $$, '남이 읽은 날은 볼 수 없다');

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
delete from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is_empty($$ select read_on from public.reading_days $$, '서재에서 빼면 읽은 날도 지워진다');

update public.library_entries set status = 'reading', current_page = 5 where id = 'bbbbbbbb-0000-0000-0000-000000000002';
reset role;
select lives_ok($$ delete from auth.users where id = '11111111-1111-1111-1111-111111111111' $$, '읽은 날이 있어도 계정을 지울 수 있다');
select is((select count(*)::int from public.reading_days where user_id = '11111111-1111-1111-1111-111111111111'), 0, '계정과 함께 읽은 날도 지워진다');

select * from finish();
rollback;
