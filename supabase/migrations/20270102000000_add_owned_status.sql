-- 갖고 있지만 아직 읽지 않은 책. 읽고 싶은 책처럼 별점과 독후감, 장소를 묻지 않는다.
alter type public.reading_status add value 'owned' after 'want';

-- 아직 읽지 않은 책은 장소에 공개하지 않는다.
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
  elsif tg_op = 'INSERT' or old.shared_place_id is distinct from new.shared_place_id then
    new.shared_at := now();
    if new.hidden_at is null and public.needs_review(new.user_id, new.id) then
      new.hidden_at := now();
    end if;
  end if;
  return new;
end;
$$;
