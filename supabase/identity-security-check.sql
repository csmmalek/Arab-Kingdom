begin;
create temporary table ak_identity_test as select gen_random_uuid() as uid,gen_random_uuid() as request_buy,gen_random_uuid() as request_name;
grant select on ak_identity_test to authenticated;
insert into auth.users(id) select uid from ak_identity_test;
select set_config('request.jwt.claim.sub',(select uid::text from ak_identity_test),true);
set local role authenticated;
select public.ak_player_profile();
do $$ begin
 if (select player_id from public.ak_profiles) not between 1000000 and 9999999 then raise exception 'Invalid player number';end if;
 begin perform public.ak_update_cosmetics('No free rename',3);raise exception 'Legacy rename bypass' using errcode='XX000';exception when sqlstate 'P0001' then if sqlerrm<>'Rename card required' then raise;end if;end;
 begin update public.ak_profiles set rename_cards=999;raise exception 'Direct card mutation';exception when insufficient_privilege then null;end;
 begin update public.ak_wallets set level=10;raise exception 'Client claimed level10';exception when insufficient_privilege then null;end;
 begin perform public.ak_identity_action((select request_buy from ak_identity_test),'buy_card','');raise exception 'Unaffordable card accepted' using errcode='XX000';exception when sqlstate 'P0001' then if sqlerrm<>'Insufficient funds' then raise;end if;end;
end $$;
reset role;
-- Only privileged server progress may unlock the milestone.
update public.ak_wallets set level=10,gems=200 where uid=(select uid from ak_identity_test);
update public.ak_wallets set level=11 where uid=(select uid from ak_identity_test);
set local role authenticated;
do $$ begin if (select rename_cards from public.ak_profiles)<>1 then raise exception 'Milestone card duplicated';end if;end $$;
select public.ak_identity_action((select request_buy from ak_identity_test),'buy_card','');
select public.ak_identity_action((select request_buy from ak_identity_test),'buy_card','');
select public.ak_identity_action((select request_name from ak_identity_test),'rename','Royal Player');
select public.ak_identity_action((select request_name from ak_identity_test),'rename','Royal Player');
do $$ begin
 if (select gems from public.ak_wallets)<>100 or (select rename_cards from public.ak_profiles)<>1 or (select name from public.ak_profiles)<>'Royal Player' or (select count(*) from public.ak_identity_receipts)<>2 then raise exception 'Duplicate card charge or rename';end if;
 begin perform public.ak_identity_action((select request_name from ak_identity_test),'rename','Different');raise exception 'Request conflict accepted' using errcode='XX000';exception when sqlstate '22023' then null;end;
end $$;
select public.ak_update_cosmetics('Legacy card use',4);
do $$ begin if (select rename_cards from public.ak_profiles)<>0 then raise exception 'Legacy card consumption failed';end if;end $$;
reset role;
update public.ak_wallets set level=1 where uid=(select uid from ak_identity_test);
update public.ak_wallets set level=10 where uid=(select uid from ak_identity_test);
set local role authenticated;
do $$ begin if (select rename_cards from public.ak_profiles)<>0 then raise exception 'Milestone regrant exploit';end if;end $$;
reset role;
select 'PASS seven-digit ID, rename enforcement, server-only milestone once, atomic 100-gem card and replay deduplication' as result;
rollback;
