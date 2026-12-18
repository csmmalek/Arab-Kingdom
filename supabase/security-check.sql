-- Run as database administrator. All synthetic fixture users/data are rolled back.
-- Tests RLS under actual PostgreSQL roles; NOT a real email-login test.
begin;
create temporary table ak_test_ids as select gen_random_uuid() as alice,gen_random_uuid() as bob;
grant select on ak_test_ids to authenticated;
insert into auth.users(id) select alice from ak_test_ids union all select bob from ak_test_ids;
select set_config('request.jwt.claim.sub',(select alice::text from ak_test_ids),true);
set local role authenticated;
select public.ak_init_player('Security test A',3);
select public.ak_init_player('Ignored retry name',4);
reset role;
select set_config('request.jwt.claim.sub',(select bob::text from ak_test_ids),true);
set local role authenticated;
select public.ak_init_player('Security test B',4);
do $$ begin
 if (select count(*) from public.ak_profiles)<>1 then raise exception 'Profile RLS failure';end if;
 if (select count(*) from public.ak_wallets)<>1 then raise exception 'Wallet RLS failure';end if;
 if (select count(*) from public.ak_profiles where name='Security test B')<>1 then raise exception 'Identity failure';end if;
 begin update public.ak_wallets set gems=999999;raise exception 'Wallet update incorrectly allowed';exception when insufficient_privilege then null;end;
 begin insert into public.ak_wallets(uid) values(gen_random_uuid());raise exception 'Wallet insert incorrectly allowed';exception when insufficient_privilege then null;end;
 perform public.ak_update_cosmetics('Renamed B',5);
 if (select gems from public.ak_wallets)<>50 then raise exception 'Wallet changed by cosmetic update';end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$ begin
 begin perform public.ak_init_player('Anonymous',3);raise exception 'Anonymous init incorrectly allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'PASS owner isolation, direct wallet write denial, idempotent initialization, cosmetic-only update and anonymous denial; fixtures rolled back' as result;
rollback;
