-- 책을 담고 빼기를 되풀이해 저장 공간을 끝없이 쓰는 일을 막는다. 책 2,000권의 표지와 책등까지 올릴 수 있다.

-- 정책 안에서 같은 테이블을 세면 정책이 다시 불리므로, 정책을 거치지 않는 함수로 센다. 자기 사진만 센다.
create function public.has_book_photo_room()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) < 4000
  from storage.objects
  where bucket_id = 'book-photos' and name like (select auth.uid())::text || '/%';
$$;

revoke execute on function public.has_book_photo_room() from public, anon;
grant execute on function public.has_book_photo_room() to authenticated;

create policy "책 사진 개수 제한" on storage.objects
  as restrictive
  for insert to authenticated
  with check (bucket_id <> 'book-photos' or (select public.has_book_photo_room()));
