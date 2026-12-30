-- 책과 읽은 장소를 함께 찍은 사진. 책을 그 장소에 공개하는 동안에만 두고, 지도의 핀과 장소 화면에 보여준다.

-- 사진 파일은 {user_id}/{entry_id}/place.jpg이고, 핀에 넣을 작은 사진은 place-thumb.jpg다.
alter table public.library_entries add column place_photo_at timestamptz;
grant update (place_photo_at) on public.library_entries to authenticated;

alter policy "본인 책 사진 등록" on storage.objects
  with check (
    bucket_id = 'book-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 2
    and storage.filename(name) in ('cover.jpg', 'spine.jpg', 'place.jpg', 'place-thumb.jpg')
    and exists (
      select 1 from public.library_entries e
      where e.user_id = (select auth.uid()) and e.id::text = (storage.foldername(objects.name))[2]
    )
  );
alter policy "본인 책 사진 교체" on storage.objects
  with check (
    bucket_id = 'book-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 2
    and storage.filename(name) in ('cover.jpg', 'spine.jpg', 'place.jpg', 'place-thumb.jpg')
    and exists (
      select 1 from public.library_entries e
      where e.user_id = (select auth.uid()) and e.id::text = (storage.foldername(objects.name))[2]
    )
  );

-- 책마다 네 장이 되었으므로, 전처럼 책 2,000권까지 올릴 수 있게 늘린다.
create or replace function public.has_book_photo_room()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) < 8000
  from storage.objects
  where bucket_id = 'book-photos' and name like (select auth.uid())::text || '/%';
$$;

create or replace function public.settle_shared_place()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('want', 'owned') or new.shared_place_id is distinct from new.place_id then
    new.shared_place_id := null;
  end if;
  if new.shared_place_id is null then
    new.shared_at := null;
    new.place_photo_at := null;
  elsif tg_op = 'INSERT' or old.shared_place_id is distinct from new.shared_place_id then
    new.shared_at := now();
    -- 전에 찍은 사진은 다른 장소의 것이다. 새 사진은 공개한 다음에 붙인다.
    new.place_photo_at := null;
    if new.hidden_at is null and public.needs_review(new.user_id, new.id) then
      new.hidden_at := now();
    end if;
  end if;
  return new;
end;
$$;

create or replace view public.shared_entries as
  select e.id, e.user_id, e.edition_id, e.shared_place_id as place_id, e.shared_at, e.cover_photo_at is not null as has_cover,
    e.place_photo_at is not null as has_place_photo
  from public.library_entries e
  where e.shared_place_id is not null
    and e.hidden_at is null
    and not exists (select 1 from public.user_blocks b where b.blocker_id = (select auth.uid()) and b.blocked_id = e.user_id)
    and not exists (select 1 from public.content_reports r where r.reporter_id = (select auth.uid()) and r.entry_id = e.id);

-- 돌려주는 칸이 늘어나므로 지우고 다시 만든다. photo_entry_id는 핀에 사진을 띄울 책으로, 가장 최근에 공개한 것이다.
drop function public.shared_places(double precision, double precision, double precision, double precision);
create function public.shared_places(p_south double precision, p_west double precision, p_north double precision, p_east double precision)
returns table (
  id uuid, source public.place_source, name text, category text, address text, lat double precision, lng double precision, book_count integer, photo_entry_id uuid
)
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
    select p.id, p.source, p.name, p.category, p.address, spot.lat, spot.lng, s.book_count, s.photo_entry_id
    from (
      select e.place_id, count(*)::integer as book_count,
        (array_agg(e.id order by e.shared_at desc, e.id) filter (where e.has_place_photo))[1] as photo_entry_id
      from public.shared_entries e group by e.place_id
    ) s
    join public.places p on p.id = s.place_id
    cross join lateral (
      select extensions.st_y(p.location::extensions.geometry) as lat, extensions.st_x(p.location::extensions.geometry) as lng
    ) spot
    where spot.lat between p_south and p_north and spot.lng between p_west and p_east
    order by s.book_count desc, p.name, p.id
    limit 100;
end;
$$;

drop function public.shared_place(uuid);
create function public.shared_place(p_place_id uuid)
returns table (
  id uuid, source public.place_source, name text, category text, address text, lat double precision, lng double precision, book_count integer, photo_entry_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.source, p.name, p.category, p.address,
    extensions.st_y(p.location::extensions.geometry), extensions.st_x(p.location::extensions.geometry), count(*)::integer,
    (array_agg(e.id order by e.shared_at desc, e.id) filter (where e.has_place_photo))[1]
  from public.places p
  join public.shared_entries e on e.place_id = p.id
  where p.id = p_place_id
  group by p.id;
$$;

drop function public.place_books(uuid, integer);
create function public.place_books(p_place_id uuid, p_offset integer default 0)
returns table (
  entry_id uuid, source public.edition_source, source_item_id text, isbn13 text, edition_label text,
  title text, author text, publisher text, has_cover boolean, has_place_photo boolean, is_mine boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, b.source, b.source_item_id, b.isbn13, b.edition_label, b.title, b.author, b.publisher, e.has_cover, e.has_place_photo,
    e.user_id = (select auth.uid())
  from public.shared_entries e
  join public.book_editions b on b.id = e.edition_id
  where e.place_id = p_place_id
  order by e.shared_at desc, e.id
  limit 20 offset greatest(p_offset, 0);
$$;

-- 찍은 사진을 이 사람에게 내줘도 되는 책만 골라 준다. 여러 장을 한 번에 물을 수 있도록 is_cover_shared를 대신한다.
-- 모르는 종류를 물으면 아무것도 주지 않는다. 책등 사진은 공개하지 않는다.
drop function public.is_cover_shared(uuid);
create function public.shared_photos(p_entry_ids uuid[], p_kind text)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.id from public.shared_entries e
  where e.id = any (p_entry_ids)
    and case p_kind when 'cover' then e.has_cover when 'place' then e.has_place_photo else false end;
$$;

revoke execute on function public.shared_places(double precision, double precision, double precision, double precision) from public, anon;
revoke execute on function public.shared_place(uuid) from public, anon;
revoke execute on function public.place_books(uuid, integer) from public, anon;
revoke execute on function public.shared_photos(uuid[], text) from public, anon;
grant execute on function public.shared_places(double precision, double precision, double precision, double precision) to authenticated;
grant execute on function public.shared_place(uuid) to authenticated;
grant execute on function public.place_books(uuid, integer) to authenticated;
grant execute on function public.shared_photos(uuid[], text) to authenticated;
