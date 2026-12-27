-- 독서 기록의 핵심 테이블과 접근 권한.
-- 원칙: 비로그인 사용자는 아무것도 읽을 수 없고, 로그인한 사용자는 자기 기록만 다룬다.

create type public.reading_status as enum ('want', 'reading', 'finished');
create type public.edition_source as enum ('yes24', 'nl', 'user');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text check (char_length(btrim(nickname)) between 2 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 한 ISBN에 표지가 다른 판본(리커버)이 여러 개 있을 수 있으므로 isbn13은 유일하지 않다.
create table public.book_editions (
  id uuid primary key default gen_random_uuid(),
  isbn13 text check (isbn13 ~ '^97[89][0-9]{10}$'),
  source public.edition_source not null,
  source_item_id text check (char_length(source_item_id) between 1 and 100),
  edition_label text check (char_length(btrim(edition_label)) between 1 and 100),
  title text check (char_length(btrim(title)) between 1 and 300),
  author text check (char_length(btrim(author)) between 1 and 300),
  publisher text check (char_length(btrim(publisher)) between 1 and 200),
  created_by uuid default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint book_editions_source_item_unique unique (source, source_item_id),
  -- 서점 약관상 책 정보는 캐시만 허용되므로, 외부 출처 판본에는 식별자만 남긴다.
  constraint book_editions_source_shape check (
    case
      when source = 'user' then
        created_by is not null
        and source_item_id is null
        and (isbn13 is not null or title is not null)
      else
        created_by is null
        and source_item_id is not null
        and title is null and author is null and publisher is null
    end
  )
);

create index book_editions_isbn13_idx on public.book_editions (isbn13);
create index book_editions_created_by_idx on public.book_editions (created_by);

create table public.library_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- 계정 삭제 시 판본과 기록이 함께 지워지므로 참조 검사를 트랜잭션 끝으로 미룬다.
  edition_id uuid not null references public.book_editions (id) deferrable initially deferred,
  status public.reading_status not null,
  rating numeric(2, 1) check (rating between 0.5 and 5),
  review text check (char_length(review) <= 10000),
  genre text check (char_length(btrim(genre)) between 1 and 40),
  total_pages integer check (total_pages between 1 and 100000),
  current_page integer not null default 0 check (current_page >= 0),
  started_on date,
  finished_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint library_entries_one_per_edition unique (user_id, edition_id),
  constraint library_entries_half_star check (rating * 2 = trunc(rating * 2)),
  constraint library_entries_page_within_total check (current_page <= total_pages),
  constraint library_entries_dates_in_order check (finished_on >= started_on)
);

create index library_entries_edition_id_idx on public.library_entries (edition_id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger library_entries_set_updated_at
  before update on public.library_entries
  for each row execute function public.set_updated_at();

create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

-- 트리거 전용 함수이므로 API에서 직접 호출할 수 없게 한다.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.create_profile_for_new_user() from public, anon, authenticated;

alter table public.profiles enable row level security;
alter table public.book_editions enable row level security;
alter table public.library_entries enable row level security;

-- 호스팅 환경의 기본 권한 설정과 무관하게 필요한 권한만 다시 부여한다.
revoke all on public.profiles, public.book_editions, public.library_entries from public, anon, authenticated;

grant select, insert, update, delete
  on public.profiles, public.book_editions, public.library_entries to service_role;

grant select, update (nickname) on public.profiles to authenticated;

grant select, delete,
  insert (isbn13, source, edition_label, title, author, publisher),
  update (isbn13, edition_label, title, author, publisher)
  on public.book_editions to authenticated;

grant select, delete,
  insert (edition_id, status, rating, review, genre, total_pages, current_page, started_on, finished_on),
  update (edition_id, status, rating, review, genre, total_pages, current_page, started_on, finished_on)
  on public.library_entries to authenticated;

create policy "본인 프로필 조회" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "본인 프로필 수정" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "공용 판본과 본인 판본 조회" on public.book_editions
  for select to authenticated using (source <> 'user' or created_by = (select auth.uid()));
create policy "본인 판본 등록" on public.book_editions
  for insert to authenticated with check (source = 'user' and created_by = (select auth.uid()));
create policy "본인 판본 수정" on public.book_editions
  for update to authenticated
  using (source = 'user' and created_by = (select auth.uid()))
  with check (source = 'user' and created_by = (select auth.uid()));
create policy "본인 판본 삭제" on public.book_editions
  for delete to authenticated using (source = 'user' and created_by = (select auth.uid()));

create policy "본인 기록 조회" on public.library_entries
  for select to authenticated using (user_id = (select auth.uid()));
-- exists 안의 조회에도 book_editions의 RLS가 적용되어, 남의 비공개 판본은 담을 수 없다.
create policy "본인 기록 등록" on public.library_entries
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.book_editions e where e.id = edition_id)
  );
create policy "본인 기록 수정" on public.library_entries
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.book_editions e where e.id = edition_id)
  );
create policy "본인 기록 삭제" on public.library_entries
  for delete to authenticated using (user_id = (select auth.uid()));
