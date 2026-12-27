-- 사용자가 직접 찍은 표지와 책등 사진. 공유 기능과 신고 기능이 생기기 전까지 본인만 볼 수 있다.

-- 사진 파일의 위치는 {user_id}/{entry_id}/cover.jpg, spine.jpg로 정해져 있다.
-- 시각은 사진이 있는지, 언제 바뀌었는지를 알려준다.
alter table public.library_entries
  add column cover_photo_at timestamptz,
  add column spine_photo_at timestamptz;

grant update (cover_photo_at, spine_photo_at) on public.library_entries to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('book-photos', 'book-photos', false, 1048576, array['image/jpeg']);

create policy "본인 책 사진 조회" on storage.objects
  for select to authenticated
  using (bucket_id = 'book-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 자기 서재에 있는 책에만, 책마다 두 장까지만 올릴 수 있다.
create policy "본인 책 사진 등록" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'book-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 2
    and storage.filename(name) in ('cover.jpg', 'spine.jpg')
    and exists (
      select 1 from public.library_entries e
      where e.user_id = (select auth.uid()) and e.id::text = (storage.foldername(objects.name))[2]
    )
  );

create policy "본인 책 사진 교체" on storage.objects
  for update to authenticated
  using (bucket_id = 'book-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (
    bucket_id = 'book-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 2
    and storage.filename(name) in ('cover.jpg', 'spine.jpg')
    and exists (
      select 1 from public.library_entries e
      where e.user_id = (select auth.uid()) and e.id::text = (storage.foldername(objects.name))[2]
    )
  );

create policy "본인 책 사진 삭제" on storage.objects
  for delete to authenticated
  using (bucket_id = 'book-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 직접 등록한 판본은 나만 보므로, 서재에서 빼면 함께 지운다.
create function public.delete_unused_user_edition()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.book_editions e
  where e.id = old.edition_id
    and e.source = 'user'
    and not exists (select 1 from public.library_entries l where l.edition_id = e.id);
  return null;
end;
$$;

revoke execute on function public.delete_unused_user_edition() from public, anon, authenticated;

create trigger library_entries_delete_unused_user_edition
  after delete on public.library_entries
  for each row execute function public.delete_unused_user_edition();
