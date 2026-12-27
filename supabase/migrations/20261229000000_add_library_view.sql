-- 서재를 갈래로 거르고, 다 읽은 순서로 쌓아 보기 위한 규칙.

-- 갈래는 서점의 분류가 아니라 앱이 정한 열 갈래(한국십진분류) 가운데 사용자가 고른 것이다.
alter table public.library_entries drop constraint library_entries_genre_check;
alter table public.library_entries add constraint library_entries_genre_check check (
  genre in ('총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사')
);

-- 언제 읽었는지 적지 않은 책은 담은 날에 쌓는다. 그러지 않으면 방금 담은 책이 탑 맨 아래에 깔린다.
alter table public.library_entries add column shelved_on date
  generated always as (coalesce(finished_on, (created_at at time zone 'Asia/Seoul')::date)) stored;
