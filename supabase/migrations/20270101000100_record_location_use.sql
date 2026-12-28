-- 위치를 쓴 사실의 기록. 위치정보법이 자동으로 남기도록 한 것으로, 어디였는지는 적지 않는다.
create table public.location_uses (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  purpose text not null check (purpose in ('nearby', 'map')),
  used_at timestamptz not null default now()
);
create index location_uses_user_id_idx on public.location_uses (user_id, used_at desc);
create index location_uses_used_at_idx on public.location_uses (used_at);
alter table public.location_uses enable row level security;
revoke all on public.location_uses from public, anon, authenticated;
grant select, insert, update, delete on public.location_uses to service_role;
-- 본인은 자기 기록을 볼 권리가 있다.
grant select (purpose, used_at) on public.location_uses to authenticated;
create policy "본인 위치 이용 기록 조회" on public.location_uses
  for select to authenticated using (user_id = (select auth.uid()));

create function public.record_location_use(p_purpose text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.consents c where c.user_id = auth.uid() and c.document = 'location') then
    raise exception '위치 이용에 동의하지 않았습니다' using errcode = 'RD002';
  end if;
  insert into public.location_uses (user_id, purpose) values (auth.uid(), p_purpose);
end;
$$;
revoke execute on function public.record_location_use(text) from public, anon;
grant execute on function public.record_location_use(text) to authenticated;

-- 동의를 거두면 그동안의 기록도 함께 지운다.
create function public.forget_location_uses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.location_uses where user_id = old.user_id;
  return null;
end;
$$;
revoke execute on function public.forget_location_uses() from public, anon, authenticated;
create trigger consents_forget_location_uses
  after delete on public.consents
  for each row when (old.document = 'location')
  execute function public.forget_location_uses();

select cron.schedule('purge-location-uses', '20 3 * * *', $$delete from public.location_uses where used_at < now() - interval '6 months'$$);
