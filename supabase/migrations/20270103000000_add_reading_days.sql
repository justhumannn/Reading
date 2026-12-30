-- 책을 읽은 날. 캘린더에 그날 가장 먼저 읽은 책의 표지를 띄운다.
-- 날짜는 앱이 보내지 않고, 읽은 쪽을 저장할 때 서버의 시각으로 저절로 남긴다.
create table public.reading_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_id uuid not null references public.library_entries (id) on delete cascade,
  read_on date not null,
  recorded_at timestamptz not null default now(),
  primary key (entry_id, read_on)
);
create index reading_days_user_id_idx on public.reading_days (user_id, read_on);
alter table public.reading_days enable row level security;
revoke all on public.reading_days from public, anon, authenticated;
grant select, insert, update, delete on public.reading_days to service_role;
grant select (entry_id, read_on, recorded_at) on public.reading_days to authenticated;
create policy "본인이 읽은 날 조회" on public.reading_days
  for select to authenticated using (user_id = (select auth.uid()));

create function public.record_reading_day()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today constant date := (now() at time zone 'Asia/Seoul')::date;
  has_read constant boolean := case new.status
    -- 줄인 쪽수는 잘못 적은 것을 바로잡은 것이다. 다만 다 읽은 책은 처음부터 다시 읽는 것이다.
    when 'reading' then new.current_page > old.current_page
      or (old.status = 'finished' and new.current_page > 0 and new.current_page <> old.current_page)
    -- 예전에 읽은 책을 이제야 정리하는 것일 수 있으므로, 다 읽은 날이 오늘일 때만 남긴다.
    when 'finished' then new.finished_on is not distinct from today
      and (old.status <> 'finished' or old.finished_on is distinct from today)
    else false
  end;
begin
  if has_read then
    insert into public.reading_days (user_id, entry_id, read_on) values (new.user_id, new.id, today)
      on conflict (entry_id, read_on) do nothing;
  end if;
  return null;
end;
$$;
revoke execute on function public.record_reading_day() from public, anon, authenticated;

create trigger library_entries_record_reading_day
  after update of status, current_page, finished_on on public.library_entries
  for each row execute function public.record_reading_day();
