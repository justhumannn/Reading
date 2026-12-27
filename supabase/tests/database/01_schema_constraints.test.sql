begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'constraints@example.com');

select is(
  (select count(*)::int from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  1, '가입하면 프로필이 자동으로 생긴다');

insert into public.book_editions (id, isbn13, source, source_item_id) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '9788936434120', 'yes24', '1001');

select lives_ok($$
  insert into public.book_editions (isbn13, source, source_item_id) values ('9788936434120', 'yes24', '1002')
$$, '같은 ISBN에 여러 판본을 등록할 수 있다');

select throws_ok($$
  insert into public.book_editions (isbn13, source, source_item_id) values ('9788936434120', 'yes24', '1001')
$$, '23505', null, '같은 출처의 같은 상품은 중복 등록할 수 없다');

select throws_ok($$
  insert into public.book_editions (isbn13, source, source_item_id) values ('12345', 'yes24', '1003')
$$, '23514', null, '13자리가 아닌 ISBN은 거부한다');

select throws_ok($$
  insert into public.book_editions (isbn13, source, source_item_id, title) values ('9788936434120', 'yes24', '1004', '제목')
$$, '23514', null, '서점 판본에는 책 정보를 영구 저장하지 않는다');

select throws_ok($$
  insert into public.book_editions (source, created_by) values ('user', '11111111-1111-1111-1111-111111111111')
$$, '23514', null, '직접 등록한 판본은 ISBN이나 제목이 있어야 한다');

select lives_ok($$
  insert into public.book_editions (isbn13, source, created_by, edition_label)
  values ('9788936434120', 'user', '11111111-1111-1111-1111-111111111111', '교보문고 리커버')
$$, 'ISBN만으로 리커버 판본을 등록할 수 있다');

select throws_ok($$
  insert into public.book_editions (isbn13, source) values ('9788936434120', 'user')
$$, '23514', null, '직접 등록한 판본에는 등록자가 있어야 한다');

insert into public.library_entries (id, user_id, edition_id, status) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-000000000001', 'reading');

select throws_ok($$
  insert into public.library_entries (user_id, edition_id, status) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', 'want')
$$, '23505', null, '같은 판본은 서재에 한 번만 담긴다');

select lives_ok($$ update public.library_entries set rating = 4.5 $$, '별점은 0.5 단위로 줄 수 있다');
select throws_ok($$ update public.library_entries set rating = 4.3 $$, '23514', null, '0.5 단위가 아닌 별점은 거부한다');
select throws_ok($$ update public.library_entries set rating = 5.5 $$, '23514', null, '5점을 넘는 별점은 거부한다');
select throws_ok($$ update public.library_entries set rating = 0 $$, '23514', null, '0점은 거부한다');
select throws_ok($$ update public.library_entries set total_pages = 100, current_page = 101 $$,
  '23514', null, '현재 페이지는 총 쪽수를 넘을 수 없다');
select throws_ok($$ update public.library_entries set started_on = '2026-02-01', finished_on = '2026-01-01' $$,
  '23514', null, '완독일은 시작일보다 빠를 수 없다');

select lives_ok($$
  insert into public.library_entries (user_id, edition_id, status)
  select '11111111-1111-1111-1111-111111111111', id, 'finished' from public.book_editions where created_by = '11111111-1111-1111-1111-111111111111';
  delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
  set constraints all immediate;
$$, '직접 등록한 판본이 서재에 있어도 계정을 삭제할 수 있다');

select is(
  (select count(*)::int from public.library_entries where user_id = '11111111-1111-1111-1111-111111111111')
    + (select count(*)::int from public.book_editions where created_by = '11111111-1111-1111-1111-111111111111')
    + (select count(*)::int from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  0, '계정을 삭제하면 개인 기록이 모두 지워진다');

select * from finish();
rollback;
