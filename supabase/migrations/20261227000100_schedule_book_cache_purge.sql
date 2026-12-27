-- 예스24 약관은 일시적인 캐시만 허용한다. 검색이 없어도 만료된 책 정보가 남지 않도록 한 시간마다 지운다.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'purge-expired-book-cache',
  '0 * * * *',
  $$ delete from public.book_api_cache where expires_at <= now() $$
);
