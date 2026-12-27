-- 이 앱은 메일 코드로만 로그인한다. 하지만 인증 서버는 비밀번호 가입도 받으므로,
-- 공격자가 남의 이메일로 비밀번호 계정을 미리 만들어 둘 수 있다.
-- 비밀번호를 아예 저장하지 않아 비밀번호 로그인이 항상 실패하게 한다.
create function public.discard_password()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.encrypted_password := '';
  return new;
end;
$$;

revoke execute on function public.discard_password() from public, anon, authenticated;

create trigger discard_password_before_write
  before insert or update of encrypted_password on auth.users
  for each row execute function public.discard_password();
