-- 약관 동의, 공개할 때 거르는 낱말, 계정을 지울 때 쓰는 사진 목록.

create type public.consent_document as enum ('terms', 'location');

-- 문서마다 마지막으로 동의한 판만 남긴다. 판은 그 문서의 시행일이다.
create table public.consents (
  user_id uuid not null references auth.users (id) on delete cascade,
  document public.consent_document not null,
  version text not null check (version ~ '^\d{4}-\d{2}-\d{2}$'),
  agreed_at timestamptz not null default now(),
  primary key (user_id, document)
);
alter table public.consents enable row level security;
revoke all on public.consents from public, anon, authenticated;
grant select, insert, update, delete on public.consents to service_role;
grant select, delete on public.consents to authenticated;

create policy "본인 동의 조회" on public.consents
  for select to authenticated using (user_id = (select auth.uid()));
-- 이용약관 동의는 계정이 있는 동안 필요하다. 위치 동의는 언제든 거둘 수 있어야 한다.
create policy "위치 동의 거두기" on public.consents
  for delete to authenticated using (user_id = (select auth.uid()) and document = 'location');

-- 동의한 시각은 서버가 적는다.
create function public.give_consent(p_document public.consent_document, p_version text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.consents (user_id, document, version) values (auth.uid(), p_document, p_version)
  on conflict (user_id, document) do update set version = excluded.version, agreed_at = now();
$$;
revoke execute on function public.give_consent(public.consent_document, text) from public, anon;
grant execute on function public.give_consent(public.consent_document, text) to authenticated;

-- 공개하는 글에 쓸 수 없는 낱말. 운영자가 대시보드에서 더하거나 뺀다.
-- '시발점'이나 '가보지'처럼 흔한 말에 들어 있는 두 글자는 넣지 않는다.
create table public.blocked_words (
  word text primary key check (word ~ '^[[:alnum:]]{2,40}$' and word = lower(word))
);
alter table public.blocked_words enable row level security;
revoke all on public.blocked_words from public, anon, authenticated;
grant select, insert, update, delete on public.blocked_words to service_role;
insert into public.blocked_words (word) values
  ('씨발'), ('씨팔'), ('씨바알'), ('시발놈'), ('시발년'), ('시발새끼'), ('개새끼'), ('개색끼'), ('병신새끼'), ('좆같'), ('좆까'), ('존나'),
  ('니애미'), ('느금마'), ('느개비'), ('엠창'), ('걸레년'), ('창녀새끼'), ('한남충'), ('김치녀'), ('틀딱충'), ('홍어새끼'), ('짱깨'), ('쪽바리'),
  ('fuck'), ('motherfucker'), ('nigger'), ('faggot'), ('cunt');

-- 글자 사이에 넣은 기호와, 글자로 치지만 보이지 않는 한글 채움 문자(U+115F, U+1160)는 빼고 견준다. 띄어쓰기까지 빼면 '다시 발견'에서 엉뚱한 말이 생기므로 남긴다.
create function public.has_blocked_word(p_text text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocked_words b
    where strpos(regexp_replace(lower(normalize(coalesce(p_text, ''), nfkc)), '[^[:alnum:][:space:]]+|[\u115F\u1160]+', '', 'g'), b.word) > 0
  );
$$;
revoke execute on function public.has_blocked_word(text) from public, anon, authenticated;

-- 서점과 공공데이터에서 온 글은 거르지 않고, 사용자가 적은 책 정보와 장소 이름만 본다.
create function public.check_shared_words()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 다른 곳에서 제목을 고치는 중이면 끝나기를 기다려, 고치기 전의 제목을 보고 공개하지 않게 한다.
  perform 1 from public.book_editions b where b.id = new.edition_id for share;
  if exists (
    select 1 from public.book_editions b
    where b.id = new.edition_id and b.source = 'user'
      and public.has_blocked_word(concat_ws(' ', b.title, b.author, b.publisher, b.edition_label))
  ) or exists (
    select 1 from public.places p where p.id = new.shared_place_id and p.source = 'user' and public.has_blocked_word(p.name)
  ) then
    raise exception '공개할 수 없는 낱말이 들어 있습니다' using errcode = 'RD001';
  end if;
  return null;
end;
$$;
revoke execute on function public.check_shared_words() from public, anon, authenticated;

-- 공개 여부는 앞선 트리거(settle_shared_place)가 정하므로, 정해진 뒤에 본다.
create trigger library_entries_check_words_on_insert
  after insert on public.library_entries
  for each row when (new.shared_place_id is not null)
  execute function public.check_shared_words();
create trigger library_entries_check_words_on_update
  after update on public.library_entries
  for each row when (
    new.shared_place_id is not null
    and (old.shared_place_id is distinct from new.shared_place_id or old.edition_id is distinct from new.edition_id)
  )
  execute function public.check_shared_words();

create function public.check_shared_book_words()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.library_entries e where e.edition_id = new.id and e.shared_place_id is not null)
    and public.has_blocked_word(concat_ws(' ', new.title, new.author, new.publisher, new.edition_label)) then
    raise exception '공개할 수 없는 낱말이 들어 있습니다' using errcode = 'RD001';
  end if;
  return null;
end;
$$;
revoke execute on function public.check_shared_book_words() from public, anon, authenticated;

create trigger book_editions_check_shared_words
  after update on public.book_editions
  for each row when (new.source = 'user')
  execute function public.check_shared_book_words();

-- 사진 파일은 저장소를 거쳐야만 지워지므로, 계정을 지우는 서버 함수에 경로를 알려준다.
create function public.user_photo_paths(p_user_id uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select o.name from storage.objects o
  where o.bucket_id = 'book-photos' and o.name like p_user_id::text || '/%'
  order by o.name
  limit 1000;
$$;
revoke execute on function public.user_photo_paths(uuid) from public, anon, authenticated;
grant execute on function public.user_photo_paths(uuid) to service_role;
