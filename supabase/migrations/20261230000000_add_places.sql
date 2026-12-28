-- 책을 읽은 장소. 공공데이터(상가정보, 도서관)와 사용자가 직접 만든 장소를 한 표에 담는다.
create extension if not exists postgis with schema extensions;
create extension if not exists pgroonga with schema extensions;

create type public.place_source as enum ('shop', 'library', 'user');

create table public.places (
  id uuid primary key default gen_random_uuid(),
  source public.place_source not null,
  -- 공공데이터에서 같은 곳을 다시 찾는 번호.
  source_key text check (char_length(source_key) between 1 and 100),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  category text check (char_length(category) between 1 and 40),
  address text check (char_length(address) between 1 and 300),
  location extensions.geography(Point, 4326) not null,
  -- 띄어쓰기를 다르게 적어도 찾도록 붙여 쓴 이름도 함께 넣는다.
  search_text text not null generated always as (name || ' ' || coalesce(address, '') || ' ' || replace(name, ' ', '')) stored,
  created_by uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- 새 공공데이터에서 사라졌지만 책이 놓여 있어 남겨 둔 곳.
  is_closed boolean not null default false,
  imported_at timestamptz,
  constraint places_source_key_unique unique (source, source_key),
  constraint places_source_shape check (
    case when source = 'user' then created_by is not null and source_key is null
      else created_by is null and source_key is not null end
  )
);

create index places_location_idx on public.places using gist (location);
-- 두 글자 한글과 낱말의 일부도 찾을 수 있도록 한 글자씩 겹쳐 색인한다.
create index places_search_text_idx on public.places using pgroonga (search_text)
  with (tokenizer = 'TokenNgram("unify_alphabet", false, "unify_symbol", false, "unify_digit", false)');
create index places_created_by_idx on public.places (created_by) where created_by is not null;

alter table public.library_entries add column place_id uuid references public.places (id) on delete set null;
create index library_entries_place_id_idx on public.library_entries (place_id) where place_id is not null;

alter table public.places enable row level security;
revoke all on public.places from public, anon, authenticated;
grant select, insert, update, delete on public.places to service_role;
-- 좌표와 만든 사람은 내보내지 않는다.
grant select (id, source, name, category, address, is_closed) on public.places to authenticated;
grant insert (place_id), update (place_id) on public.library_entries to authenticated;

create policy "공용 장소와 내가 만든 장소 조회" on public.places
  for select to authenticated using (source <> 'user' or created_by = (select auth.uid()));

-- exists 안에도 places의 정책이 적용되어, 남이 만든 장소에는 책을 둘 수 없다.
alter policy "본인 기록 등록" on public.library_entries with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.book_editions e where e.id = edition_id)
  and (place_id is null or exists (select 1 from public.places p where p.id = place_id))
);
alter policy "본인 기록 수정" on public.library_entries with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.book_editions e where e.id = edition_id)
  and (place_id is null or exists (select 1 from public.places p where p.id = place_id))
);

create function public.to_location(p_lat double precision, p_lng double precision)
returns extensions.geography
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_lat is null or p_lng is null or not (p_lat between -90 and 90 and p_lng between -180 and 180) then
    raise exception '위도와 경도가 올바르지 않습니다' using errcode = '22023';
  end if;
  return extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography;
end;
$$;

-- 아래 두 함수는 security definer다. 행 단위 정책이 걸린 표에서는 공간 색인과 글자 색인을 쓸 수 없어서다.
-- 대신 정책과 같은 조건을 직접 건다. 받은 위치는 찾는 데만 쓰고 남기지 않는다.
create function public.nearby_places(p_lat double precision, p_lng double precision)
returns table (id uuid, source public.place_source, name text, category text, address text, distance_m integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  here extensions.geography := public.to_location(p_lat, p_lng);
begin
  return query
    select p.id, p.source, p.name, p.category, p.address, round(extensions.st_distance(p.location, here))::integer
    from public.places p
    where extensions.st_dwithin(p.location, here, 500)
      and not p.is_closed
      and (p.source <> 'user' or p.created_by = (select auth.uid()))
    order by p.location operator(extensions.<->) here
    limit 30;
end;
$$;

create function public.search_places(p_query text, p_lat double precision default null, p_lng double precision default null)
returns table (id uuid, source public.place_source, name text, category text, address text, distance_m integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  here extensions.geography := case when p_lat is not null then public.to_location(p_lat, p_lng) end;
  words text;
  first_word text;
begin
  -- 낱말마다 따옴표로 감싸 검색 문법으로 읽히지 않게 한다.
  select string_agg('"' || w.word || '"', ' ' order by w.position), min(w.word) filter (where w.position = 1)
    into words, first_word
    from (
      select s.word, row_number() over (order by s.position) as position
      from regexp_split_to_table(left(p_query, 100), '[^[:alnum:]]+') with ordinality as s (word, position)
      where s.word <> ''
    ) w;
  if words is null then
    return;
  end if;
  return query
    select p.id, p.source, p.name, p.category, p.address, round(extensions.st_distance(p.location, here))::integer
    from public.places p
    where p.search_text operator(extensions.&@~) words
      and not p.is_closed
      and (p.source <> 'user' or p.created_by = (select auth.uid()))
    order by p.location operator(extensions.<->) here, starts_with(p.name, first_word) desc, char_length(p.name), p.name, p.id
    limit 30;
end;
$$;

-- 자주 가는 곳을 다시 찾지 않도록 최근에 책을 둔 장소를 보여준다.
create function public.recent_places()
returns table (id uuid, source public.place_source, name text, category text, address text, distance_m integer)
language sql
stable
set search_path = ''
as $$
  select p.id, p.source, p.name, p.category, p.address, null::integer
  from public.places p
  join (
    select e.place_id, max(e.updated_at) as used_at
    from public.library_entries e
    where e.user_id = (select auth.uid()) and e.place_id is not null
    group by e.place_id
  ) used on used.place_id = p.id
  where not p.is_closed
  order by used.used_at desc
  limit 5;
$$;

create function public.create_place(p_name text, p_lat double precision, p_lng double precision)
returns table (id uuid, source public.place_source, name text, category text, address text, distance_m integer)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  -- 한꺼번에 여러 번 불러 한도를 넘기지 못하게 한 사람씩 차례로 센다.
  perform pg_advisory_xact_lock(hashtextextended('create_place:' || auth.uid()::text, 0));
  if (select count(*) from public.places p where p.created_by = auth.uid()) >= 500 then
    raise exception '장소는 500곳까지 만들 수 있습니다' using errcode = '54000';
  end if;
  return query
    insert into public.places (source, name, location, created_by)
    values ('user', btrim(p_name), public.to_location(p_lat, p_lng), auth.uid())
    returning places.id, places.source, places.name, places.category, places.address, null::integer;
end;
$$;

-- 공공데이터 가져오기. scripts/places가 1,000곳씩 나눠 부른다.
create function public.import_places(p_source public.place_source, p_imported_at timestamptz, p_places jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  saved integer;
begin
  if p_source = 'user' then
    raise exception '공공데이터만 가져올 수 있습니다' using errcode = '22023';
  end if;
  insert into public.places (source, source_key, name, category, address, location, imported_at)
  select p_source, r.key, r.name, r.category, r.address, public.to_location(r.lat, r.lng), p_imported_at
  from jsonb_to_recordset(p_places) as r (key text, name text, category text, address text, lat double precision, lng double precision)
  on conflict (source, source_key) do update set
    name = excluded.name, category = excluded.category, address = excluded.address, location = excluded.location,
    imported_at = excluded.imported_at, is_closed = false;
  get diagnostics saved = row_count;
  return saved;
end;
$$;

-- 이번에 가져온 파일에 없는 장소를 정리한다. 일부 지역 파일만 넣고 부르면 나머지가 모두 사라지므로 절반이 안 되면 멈춘다.
create function public.remove_missing_places(p_source public.place_source, p_imported_at timestamptz)
returns integer
language plpgsql
set search_path = ''
set statement_timeout = '120s'
as $$
declare
  total integer;
  imported integer;
  removed integer;
begin
  select count(*), count(*) filter (where imported_at = p_imported_at) into total, imported
    from public.places where source = p_source and not is_closed;
  if p_source = 'user' or imported * 2 < total then
    raise exception '전체 파일을 가져온 뒤에만 정리할 수 있습니다 (% / %)', imported, total using errcode = '22023';
  end if;
  update public.places p set is_closed = true
    where p.source = p_source and p.imported_at <> p_imported_at and not p.is_closed
      and exists (select 1 from public.library_entries e where e.place_id = p.id);
  delete from public.places p
    where p.source = p_source and p.imported_at <> p_imported_at
      and not exists (select 1 from public.library_entries e where e.place_id = p.id);
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke execute on function public.to_location(double precision, double precision) from public, anon, authenticated;
revoke execute on function public.nearby_places(double precision, double precision) from public, anon;
revoke execute on function public.search_places(text, double precision, double precision) from public, anon;
revoke execute on function public.recent_places() from public, anon;
revoke execute on function public.create_place(text, double precision, double precision) from public, anon;
revoke execute on function public.import_places(public.place_source, timestamptz, jsonb) from public, anon, authenticated;
revoke execute on function public.remove_missing_places(public.place_source, timestamptz) from public, anon, authenticated;
grant execute on function public.nearby_places(double precision, double precision) to authenticated;
grant execute on function public.search_places(text, double precision, double precision) to authenticated;
grant execute on function public.recent_places() to authenticated;
grant execute on function public.create_place(text, double precision, double precision) to authenticated;
grant execute on function public.to_location(double precision, double precision) to service_role;
grant execute on function public.import_places(public.place_source, timestamptz, jsonb) to service_role;
grant execute on function public.remove_missing_places(public.place_source, timestamptz) to service_role;

-- 만들어 놓고 책을 두지 않았거나 책을 모두 옮긴 장소는 하루가 지나면 지운다.
-- 막 고르고 아직 저장하지 않은 장소를 지우는 일이 드물도록, 한국 시각 새벽 4시 30분에 한 번만 돈다.
select cron.schedule(
  'purge-unused-user-places',
  '30 19 * * *',
  $$
    delete from public.places p
    where p.source = 'user' and p.created_at < now() - interval '1 day'
      and not exists (select 1 from public.library_entries e where e.place_id = p.id)
  $$
);
