-- 책 검색 서버 함수가 쓰는 임시 캐시와 호출 한도.
-- 서점 약관상 책 정보는 일시 저장만 허용되므로 모든 캐시에 만료 시각이 있다.

create table public.book_api_cache (
  -- 검색어를 그대로 남기지 않도록 SHA-256 해시만 저장한다.
  cache_key text primary key check (cache_key ~ '^[0-9a-f]{64}$'),
  payload jsonb not null,
  expires_at timestamptz not null
);
create index book_api_cache_expires_at_idx on public.book_api_cache (expires_at);

create table public.book_api_usage (
  bucket text not null check (char_length(bucket) between 1 and 100),
  window_start timestamptz not null,
  used integer not null check (used > 0),
  primary key (bucket, window_start)
);
create index book_api_usage_window_start_idx on public.book_api_usage (window_start);

create function public.store_book_api_cache(p_cache_key text, p_payload jsonb, p_ttl_seconds integer)
returns void
language sql
set search_path = ''
as $$
  delete from public.book_api_cache where cache_key in (
    select cache_key from public.book_api_cache where expires_at < now() limit 100 for update skip locked
  );
  insert into public.book_api_cache (cache_key, payload, expires_at)
  values (p_cache_key, p_payload, now() + make_interval(secs => p_ttl_seconds))
  on conflict (cache_key) do update set payload = excluded.payload, expires_at = excluded.expires_at;
$$;

-- 한도 안이면 사용량을 더하고 true, 넘으면 더하지 않고 false를 돌려준다.
create function public.take_book_api_quota(p_bucket text, p_window_seconds integer, p_limit integer, p_cost integer)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if p_cost > p_limit then
    return false;
  end if;

  delete from public.book_api_usage where (bucket, window_start) in (
    select u.bucket, u.window_start from public.book_api_usage u
    where u.window_start < now() - interval '2 days' limit 100 for update skip locked
  );

  insert into public.book_api_usage as u (bucket, window_start, used)
  values (
    p_bucket,
    -- 예스24의 일일 한도는 한국 시각 자정에 초기화된다.
    date_bin(make_interval(secs => p_window_seconds), now(), timestamptz '2000-01-01 00:00+09'),
    p_cost
  )
  on conflict (bucket, window_start) do update set used = u.used + excluded.used
    where u.used + excluded.used <= p_limit;
  return found;
end;
$$;

alter table public.book_api_cache enable row level security;
alter table public.book_api_usage enable row level security;

revoke all on public.book_api_cache, public.book_api_usage from public, anon, authenticated;
grant select, insert, update, delete on public.book_api_cache, public.book_api_usage to service_role;

revoke execute on function public.store_book_api_cache(text, jsonb, integer) from public, anon, authenticated;
revoke execute on function public.take_book_api_quota(text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.store_book_api_cache(text, jsonb, integer) to service_role;
grant execute on function public.take_book_api_quota(text, integer, integer, integer) to service_role;
