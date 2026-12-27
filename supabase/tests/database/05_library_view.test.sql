begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'alice@example.com');
insert into public.book_editions (id, source, source_item_id) values ('aaaaaaaa-0000-0000-0000-000000000001', 'yes24', 'view-1');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok($$ insert into public.library_entries (edition_id, status, genre) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'finished', '문학') $$, '갈래를 골라 담을 수 있다');
select throws_ok($$ update public.library_entries set genre = '소설' $$, '23514', null, '열 갈래에 없는 이름은 거부한다');
select lives_ok($$ update public.library_entries set genre = null $$, '갈래를 비울 수 있다');

select is((select shelved_on from public.library_entries), (now() at time zone 'Asia/Seoul')::date, '다 읽은 날을 모르면 담은 날에 쌓는다');
update public.library_entries set finished_on = '2025-03-02';
select is((select shelved_on from public.library_entries), '2025-03-02'::date, '다 읽은 날을 적으면 그날에 쌓는다');
select throws_ok($$ update public.library_entries set shelved_on = '2020-01-01' $$, '428C9', null, '쌓은 날은 직접 고칠 수 없다');

select * from finish();
rollback;
