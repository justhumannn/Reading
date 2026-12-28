-- 읽은 장소에 책을 놓아 다른 사람에게 보여준다. 책과 장소만 이름 없이 보이고,
-- 누가 언제 읽었는지, 별점, 독후감은 어떤 함수로도 내보내지 않는다.

create type public.report_reason as enum ('cover', 'text', 'privacy', 'other');

alter table public.library_entries
  -- 공개하기로 한 장소. 읽은 장소와 다르면 공개가 아니므로, 장소만 바꿨을 때 새 장소가 몰래 공개되지 않는다.
  add column shared_place_id uuid,
  add column shared_at timestamptz,
  -- 신고가 쌓여 가려진 시각. 운영자만 되돌린다.
  add column hidden_at timestamptz;

create index library_entries_shared_place_id_idx on public.library_entries (shared_place_id) where shared_place_id is not null;
grant insert (shared_place_id), update (shared_place_id) on public.library_entries to authenticated;

-- 신고와 차단은 아래 함수로만 다룬다.
create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  -- 책을 지워 신고를 피하지 못하게, 책이 사라져도 신고는 남긴다.
  entry_id uuid references public.library_entries (id) on delete set null,
  reported_user_id uuid not null references auth.users (id) on delete cascade,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reason public.report_reason not null,
  -- 신고한 뒤에 고쳐도 알 수 있도록 그때 보이던 글을 남긴다.
  snapshot text not null,
  created_at timestamptz not null default now(),
  -- 운영자가 살펴본 시각. 살펴본 신고는 가리는 기준에서 뺀다.
  reviewed_at timestamptz,
  constraint content_reports_once_per_reader unique (reporter_id, entry_id)
);
create index content_reports_entry_id_idx on public.content_reports (entry_id);
create index content_reports_reported_user_id_idx on public.content_reports (reported_user_id);

create table public.user_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);
create index user_blocks_blocked_id_idx on public.user_blocks (blocked_id);

alter table public.content_reports enable row level security;
alter table public.user_blocks enable row level security;
revoke all on public.content_reports, public.user_blocks from public, anon, authenticated;
grant select, insert, update, delete on public.content_reports, public.user_blocks to service_role;

-- 이 책에 쌓인 신고를 살펴봐야 하는지. 지운 책의 신고도 더해, 지웠다 다시 담아 신고를 피하지 못하게 한다.
-- 누가 신고당했는지 알 수 있으므로 앱에는 열지 않는다.
create function public.needs_review(p_user_id uuid, p_entry_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct r.reporter_id) >= 3 from public.content_reports r
  where r.reported_user_id = p_user_id and (r.entry_id = p_entry_id or r.entry_id is null) and r.reviewed_at is null;
$$;
revoke execute on function public.needs_review(uuid, uuid) from public, anon, authenticated;

create function public.settle_shared_place()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'want' or new.shared_place_id is distinct from new.place_id then
    new.shared_place_id := null;
  end if;
  if new.shared_place_id is null then
    new.shared_at := null;
  elsif tg_op = 'INSERT' or old.shared_place_id is distinct from new.shared_place_id then
    new.shared_at := now();
    if new.hidden_at is null and public.needs_review(new.user_id, new.id) then
      new.hidden_at := now();
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.settle_shared_place() from public, anon, authenticated;

create trigger library_entries_settle_shared_place
  before insert or update on public.library_entries
  for each row execute function public.settle_shared_place();

-- 지금 이 사람에게 보여도 되는 공개된 책. 공유 기능은 반드시 이 뷰를 거쳐 읽는다.
-- user_id가 들어 있으므로 앱에는 열지 않고, 아래의 security definer 함수만 쓴다.
create view public.shared_entries as
  select e.id, e.user_id, e.edition_id, e.shared_place_id as place_id, e.shared_at, e.cover_photo_at is not null as has_cover
  from public.library_entries e
  where e.shared_place_id is not null
    and e.hidden_at is null
    and not exists (select 1 from public.user_blocks b where b.blocker_id = (select auth.uid()) and b.blocked_id = e.user_id)
    and not exists (select 1 from public.content_reports r where r.reporter_id = (select auth.uid()) and r.entry_id = e.id);
revoke all on public.shared_entries from public, anon, authenticated;

-- 보고 있는 지도 안에서 책이 놓인 장소. 넓게 보면 책이 많은 곳부터 추린다.
create function public.shared_places(p_south double precision, p_west double precision, p_north double precision, p_east double precision)
returns table (id uuid, source public.place_source, name text, category text, address text, lat double precision, lng double precision, book_count integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  -- 네 값이 하나라도 비면 조건이 null이 되므로 is not true로 거른다.
  if (p_south between -90 and 90 and p_north between -90 and 90 and p_west between -180 and 180 and p_east between -180 and 180
      and p_south < p_north and p_west < p_east) is not true then
    raise exception '지도의 범위가 올바르지 않습니다' using errcode = '22023';
  end if;
  return query
    select p.id, p.source, p.name, p.category, p.address, spot.lat, spot.lng, s.book_count
    from (select e.place_id, count(*)::integer as book_count from public.shared_entries e group by e.place_id) s
    join public.places p on p.id = s.place_id
    cross join lateral (
      select extensions.st_y(p.location::extensions.geometry) as lat, extensions.st_x(p.location::extensions.geometry) as lng
    ) spot
    where spot.lat between p_south and p_north and spot.lng between p_west and p_east
    order by s.book_count desc, p.name, p.id
    limit 100;
end;
$$;

create function public.shared_place(p_place_id uuid)
returns table (id uuid, source public.place_source, name text, category text, address text, lat double precision, lng double precision, book_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.source, p.name, p.category, p.address,
    extensions.st_y(p.location::extensions.geometry), extensions.st_x(p.location::extensions.geometry), count(*)::integer
  from public.places p
  join public.shared_entries e on e.place_id = p.id
  where p.id = p_place_id
  group by p.id;
$$;

create function public.place_books(p_place_id uuid, p_offset integer default 0)
returns table (
  entry_id uuid, source public.edition_source, source_item_id text, isbn13 text, edition_label text,
  title text, author text, publisher text, has_cover boolean, is_mine boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, b.source, b.source_item_id, b.isbn13, b.edition_label, b.title, b.author, b.publisher, e.has_cover, e.user_id = (select auth.uid())
  from public.shared_entries e
  join public.book_editions b on b.id = e.edition_id
  where e.place_id = p_place_id
  order by e.shared_at desc, e.id
  limit 20 offset greatest(p_offset, 0);
$$;

-- 서로 다른 세 사람이 신고하면 운영자가 살펴볼 때까지 모두에게 가린다.
create function public.report_shared_book(p_entry_id uuid, p_reason public.report_reason)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  owner_id uuid;
  shown text;
begin
  -- 빈 까닭으로 저장하다 실패하면 누구의 책인지 담긴 행이 오류로 나가므로 먼저 거른다.
  if p_reason is null then
    raise exception '신고하는 까닭이 필요합니다' using errcode = '22023';
  end if;
  -- 한 사람이 여러 책을 동시에 신고해 하루 한도를 넘지 못하게 한다.
  perform pg_advisory_xact_lock(hashtextextended('report:' || me::text, 0));
  -- 동시에 신고해도 수를 바르게 세도록 책을 잠근다.
  select e.user_id, concat_ws(' / ', b.source, b.source_item_id, b.isbn13, b.edition_label, b.title, b.author, b.publisher, p.name)
    into owner_id, shown
    from public.library_entries e
    join public.book_editions b on b.id = e.edition_id
    join public.places p on p.id = e.shared_place_id
    where e.id = p_entry_id and e.hidden_at is null and e.user_id <> me
    for update of e;
  if owner_id is null then
    raise exception '공개된 책이 아닙니다' using errcode = 'P0002';
  end if;
  if (select count(*) from public.content_reports r where r.reporter_id = me and r.created_at > now() - interval '1 day') >= 30 then
    raise exception '하루에 30번까지 신고할 수 있습니다' using errcode = '54000';
  end if;
  insert into public.content_reports (entry_id, reported_user_id, reporter_id, reason, snapshot)
    values (p_entry_id, owner_id, me, p_reason, shown)
    on conflict (reporter_id, entry_id) do nothing;
  if public.needs_review(owner_id, p_entry_id) then
    update public.library_entries set hidden_at = now() where id = p_entry_id;
  end if;
end;
$$;

-- 이름 없이 보여주므로, 누구인지 알리지 않고 그 책을 놓은 사람을 차단한다.
create function public.block_sharer(p_entry_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
begin
  -- 방금 신고해서 가려진 책으로도 차단할 수 있어야 하므로 hidden_at은 보지 않는다.
  select e.user_id into owner_id from public.library_entries e
    where e.id = p_entry_id and e.shared_place_id is not null and e.user_id <> auth.uid();
  if owner_id is null then
    raise exception '공개된 책이 아닙니다' using errcode = 'P0002';
  end if;
  insert into public.user_blocks (blocker_id, blocked_id) values (auth.uid(), owner_id) on conflict do nothing;
end;
$$;

create function public.count_blocked_sharers()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.user_blocks where blocker_id = (select auth.uid());
$$;

create function public.unblock_all_sharers()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.user_blocks where blocker_id = (select auth.uid());
$$;

-- 찍은 표지를 이 사람에게 내줘도 되는지. 파일을 직접 열어 주면 경로의 사용자 번호와 올린 시각까지 보이므로,
-- 서버 함수 covers가 이것을 확인한 뒤 사진의 내용만 내준다.
create function public.is_cover_shared(p_entry_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.shared_entries e where e.id = p_entry_id and e.has_cover);
$$;

revoke execute on function public.shared_places(double precision, double precision, double precision, double precision) from public, anon;
revoke execute on function public.shared_place(uuid) from public, anon;
revoke execute on function public.place_books(uuid, integer) from public, anon;
revoke execute on function public.report_shared_book(uuid, public.report_reason) from public, anon;
revoke execute on function public.block_sharer(uuid) from public, anon;
revoke execute on function public.count_blocked_sharers() from public, anon;
revoke execute on function public.unblock_all_sharers() from public, anon;
revoke execute on function public.is_cover_shared(uuid) from public, anon;
grant execute on function public.shared_places(double precision, double precision, double precision, double precision) to authenticated;
grant execute on function public.shared_place(uuid) to authenticated;
grant execute on function public.place_books(uuid, integer) to authenticated;
grant execute on function public.report_shared_book(uuid, public.report_reason) to authenticated;
grant execute on function public.block_sharer(uuid) to authenticated;
grant execute on function public.count_blocked_sharers() to authenticated;
grant execute on function public.unblock_all_sharers() to authenticated;
grant execute on function public.is_cover_shared(uuid) to authenticated;
