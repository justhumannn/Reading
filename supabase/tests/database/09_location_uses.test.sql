begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email)
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid, 'user' || n || '@example.com' from generate_series(1, 2) n;
create function pg_temp.act_as(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as(1);
select throws_ok($$ select public.record_location_use('nearby') $$, 'RD002', null, '동의하지 않으면 위치를 쓸 수 없다');
select public.give_consent('location', '2027-01-01');
select lives_ok($$ select public.record_location_use('nearby') $$, '동의하면 쓴 사실을 남긴다');
select throws_ok($$ select public.record_location_use('ads') $$, '23514', null, '정해진 용도로만 쓴다');
select results_eq($$ select purpose from public.location_uses $$, array['nearby'], '내 기록을 본다');
select throws_ok($$ insert into public.location_uses (user_id, purpose) values ('00000000-0000-0000-0000-000000000002', 'map') $$, '42501', null, '기록을 꾸밀 수 없다');
select pg_temp.act_as(2);
select is_empty($$ select purpose from public.location_uses $$, '남의 기록은 볼 수 없다');
select pg_temp.act_as(1);
select public.give_consent('terms', '2027-01-01');
delete from public.consents;
select is_empty($$ select purpose from public.location_uses $$, '동의를 거두면 기록도 지워진다');
reset role;
select hasnt_column('public', 'location_uses', 'location', '어디였는지는 적지 않는다');
select is((select count(*)::int from cron.job where jobname = 'purge-location-uses'), 1, '오래된 기록은 날마다 지운다');

select * from finish();
rollback;
