begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com');
insert into public.book_editions (id, source, source_item_id, title, created_by) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'yes24', 'photo-1', null, null),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'user', null, '독립출판 책', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'user', null, '계정과 함께 지워질 책', '11111111-1111-1111-1111-111111111111');
insert into public.library_entries (id, user_id, edition_id, status) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', 'finished'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'finished'),
  ('bbbbbbbb-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000003', 'finished');

select ok(not public, '책 사진 버킷은 비공개다') from storage.buckets where id = 'book-photos';
select is(allowed_mime_types, array['image/jpeg'], 'JPEG만 받는다') from storage.buckets where id = 'book-photos';

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok($$ insert into storage.objects (bucket_id, name) values
  ('book-photos', '11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000001/cover.jpg') $$, '자기 책의 표지를 올릴 수 있다');
select throws_ok($$ insert into storage.objects (bucket_id, name) values
  ('book-photos', '11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000001/extra.jpg') $$, '42501', null, '표지와 책등이 아닌 파일은 올릴 수 없다');
select throws_ok($$ insert into storage.objects (bucket_id, name) values
  ('book-photos', '11111111-1111-1111-1111-111111111111/cccccccc-0000-0000-0000-000000000009/cover.jpg') $$, '42501', null, '서재에 없는 책의 사진은 올릴 수 없다');
select throws_ok($$ insert into storage.objects (bucket_id, name) values
  ('book-photos', '11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000001/more/cover.jpg') $$, '42501', null, '더 깊은 폴더에는 올릴 수 없다');
select lives_ok($$ update public.library_entries set cover_photo_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000001' $$, '사진을 올린 시각을 기록할 수 있다');

delete from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select is((select count(*)::int from public.book_editions where id = 'aaaaaaaa-0000-0000-0000-000000000002'), 0, '서재에서 빼면 직접 등록한 판본도 지워진다');
delete from public.library_entries where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is((select count(*)::int from public.book_editions where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 1, '서재에서 빼도 공용 판본은 남는다');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from storage.objects where bucket_id = 'book-photos'), 0, 'bob은 alice의 사진을 볼 수 없다');
select throws_ok($$ insert into storage.objects (bucket_id, name) values
  ('book-photos', '11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000003/cover.jpg') $$, '42501', null, 'bob은 alice의 폴더에 올릴 수 없다');
reset role;

insert into storage.objects (bucket_id, name)
  select 'book-photos', '22222222-2222-2222-2222-222222222222/old/' || n || '.jpg' from generate_series(1, 4000) n;
insert into public.library_entries (id, user_id, edition_id, status) values
  ('bbbbbbbb-0000-0000-0000-000000000004', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000001', 'finished');
set local role authenticated;
select throws_ok($$ insert into storage.objects (bucket_id, name) values
  ('book-photos', '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000004/cover.jpg') $$, '42501', null, '한 사람이 사진을 끝없이 쌓을 수 없다');
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok($$ insert into storage.objects (bucket_id, name) values
  ('book-photos', '11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000003/cover.jpg') $$, '남이 한도를 채워도 나는 올릴 수 있다');
reset role;

select lives_ok($$ delete from auth.users where id = '11111111-1111-1111-1111-111111111111' $$, '직접 등록한 책이 있어도 계정을 지울 수 있다');
select is((select count(*)::int from public.book_editions where id = 'aaaaaaaa-0000-0000-0000-000000000003'), 0, '계정과 함께 직접 등록한 판본도 지워진다');

select * from finish();
rollback;
