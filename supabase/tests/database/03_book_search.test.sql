begin;
select plan(14);

select ok(relrowsecurity, relname || ' 테이블에 RLS가 켜져 있다')
  from pg_class where oid in ('public.book_api_cache'::regclass, 'public.book_api_usage'::regclass) order by relname;

select table_privs_are('public', 'book_api_cache', 'authenticated', array[]::text[], '로그인 사용자는 캐시에 접근할 수 없다');
select table_privs_are('public', 'book_api_usage', 'authenticated', array[]::text[], '로그인 사용자는 사용량에 접근할 수 없다');
select function_privs_are('public', 'take_book_api_quota', array['text', 'integer', 'integer', 'integer'], 'authenticated', array[]::text[], '로그인 사용자는 한도를 직접 쓸 수 없다');
select function_privs_are('public', 'store_book_api_cache', array['text', 'jsonb', 'integer'], 'authenticated', array[]::text[], '로그인 사용자는 캐시를 쓸 수 없다');
select function_privs_are('public', 'take_book_api_quota', array['text', 'integer', 'integer', 'integer'], 'anon', array[]::text[], '비로그인 사용자는 한도를 직접 쓸 수 없다');

select is((select schedule from cron.job where jobname = 'purge-expired-book-cache' and active), '0 * * * *', '만료된 캐시를 한 시간마다 지운다');

set local role service_role;

select ok(public.take_book_api_quota('test:a', 86400, 3, 2), '한도 안에서는 허용한다');
select ok(not public.take_book_api_quota('test:a', 86400, 3, 2), '한도를 넘기는 요청은 거절한다');
select ok(public.take_book_api_quota('test:a', 86400, 3, 1), '거절한 요청은 한도를 쓰지 않는다');
select ok(not public.take_book_api_quota('test:b', 86400, 3, 4), '첫 요청이라도 한도보다 크면 거절한다');

insert into public.book_api_cache (cache_key, payload, expires_at) values (repeat('a', 64), '{}', now() - interval '1 second');
select lives_ok(
  $$ select public.store_book_api_cache(repeat('b', 64), '{"v": 1}', 60), public.store_book_api_cache(repeat('b', 64), '{"v": 2}', 60) $$,
  '같은 키로 다시 저장할 수 있다');
select is(
  (select jsonb_object_agg(left(cache_key, 1), payload ->> 'v') from public.book_api_cache where cache_key in (repeat('a', 64), repeat('b', 64))),
  '{"b": "2"}'::jsonb, '새 값으로 바뀌고, 만료된 캐시는 지워진다');

select * from finish();
rollback;
