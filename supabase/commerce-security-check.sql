-- Execute as database administrator. Synthetic fixture identities and purchases are rolled back.
-- Actual Postgres/RLS/RPC tests, not real email-login or parallel-connection load tests.
begin;
create temporary table ak_shop_test as select gen_random_uuid() as alice,gen_random_uuid() as bob,gen_random_uuid() as request_a,gen_random_uuid() as request_b,gen_random_uuid() as request_c;
grant select on ak_shop_test to authenticated;
insert into auth.users(id) select alice from ak_shop_test union all select bob from ak_shop_test;
select set_config('request.jwt.claim.sub',(select alice::text from ak_shop_test),true);
set local role authenticated;
select public.ak_shop_state();
select public.ak_purchase((select request_a from ak_shop_test),'coin:c500');
do $$ declare r jsonb;begin
 r:=public.ak_purchase((select request_a from ak_shop_test),'coin:c500');
 if not (r->>'duplicate')::boolean then raise exception 'Missing duplicate acknowledgement';end if;
 if (select coins from public.ak_wallets)<>2500 or (select gems from public.ak_wallets)<>40 or (select count(*) from public.ak_purchase_receipts)<>1 then raise exception 'Duplicate charge or incorrect exchange';end if;
 begin perform public.ak_purchase((select request_a from ak_shop_test),'tool:hammer');raise exception 'Conflicting item incorrectly allowed' using errcode='XX000';exception when sqlstate '22023' then null;end;
end $$;
reset role;
update public.ak_wallets set last_purchase_at=null where uid=(select alice from ak_shop_test);
set local role authenticated;
select public.ak_purchase((select request_b from ak_shop_test),'tool:hammer');
reset role;
update public.ak_wallets set last_purchase_at=null where uid=(select alice from ak_shop_test);
set local role authenticated;
do $$ begin
 if (select coins from public.ak_wallets)<>2200 or (select hammer from public.ak_inventory)<>1 then raise exception 'Tool purchase mismatch';end if;
 begin perform public.ak_purchase((select request_c from ak_shop_test),'chest:royal');raise exception 'Insufficient funds accepted' using errcode='XX000';exception when sqlstate 'P0001' then if sqlerrm<>'Insufficient funds' then raise;end if;end;
 if (select coins from public.ak_wallets)<>2200 or (select gems from public.ak_wallets)<>40 or (select count(*) from public.ak_purchase_receipts)<>2 then raise exception 'Failed purchase changed balances or receipts';end if;
 begin update public.ak_inventory set hammer=99999;raise exception 'Direct inventory write allowed';exception when insufficient_privilege then null;end;
 begin insert into public.ak_purchase_receipts(uid,request_id,item_id,currency,cost,rewards) values(auth.uid(),gen_random_uuid(),'fake','coins',1,'{}');raise exception 'Forged receipt allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
update public.ak_wallets set last_purchase_at=clock_timestamp()+interval '1 minute' where uid=(select alice from ak_shop_test);
set local role authenticated;
do $$ begin
 begin perform public.ak_purchase((select request_c from ak_shop_test),'tool:hammer');raise exception 'Rate limit bypassed' using errcode='XX000';exception when sqlstate 'P0001' then if sqlerrm<>'Please wait before another purchase' then raise;end if;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',(select bob::text from ak_shop_test),true);
set local role authenticated;
select public.ak_shop_state();
do $$ begin
 if (select count(*) from public.ak_purchase_receipts)<>0 or (select hammer from public.ak_inventory)<>0 then raise exception 'Other account data leaked';end if;
end $$;
select public.ak_purchase((select request_a from ak_shop_test),'coin:c500');
reset role;
do $$ begin
 if (select coins from public.ak_wallets where uid=(select alice from ak_shop_test))<>2200 then raise exception 'Cross-account purchase mutation';end if;
end $$;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$ begin
 begin perform public.ak_shop_state();raise exception 'Anonymous commerce access allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'PASS atomic exchange/tool purchase, retry deduplication, request conflict, insufficient-funds rollback, rate limit, RLS, forged-write denial and owner isolation' as result;
rollback;

-- Deterministic chest reward replay check, also fully rolled back.
begin;
create temporary table ak_chest_test as select gen_random_uuid() as uid,gen_random_uuid() as request_id;
grant select on ak_chest_test to authenticated;
insert into auth.users(id) select uid from ak_chest_test;
select set_config('request.jwt.claim.sub',(select uid::text from ak_chest_test),true);
set local role authenticated;
select public.ak_shop_state();
select public.ak_purchase((select request_id from ak_chest_test),'chest:snow');
select public.ak_purchase((select request_id from ak_chest_test),'chest:snow');
do $$ begin
 if (select coins from public.ak_wallets)<>800 or (select gems from public.ak_wallets)<>62 or (select hammer from public.ak_inventory)<>1 or (select count(*) from public.ak_purchase_receipts)<>1 then raise exception 'Chest reward/deduplication failure';end if;
end $$;
reset role;
select 'PASS server-priced chest rewards applied exactly once; fixtures rolled back' as result;
rollback;
