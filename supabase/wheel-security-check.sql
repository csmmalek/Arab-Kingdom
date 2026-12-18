-- Run via management connection. Synthetic identities only; all changes rolled back.
begin;
create temporary table ak_wheel_test as select gen_random_uuid() as alice,gen_random_uuid() as bob,gen_random_uuid() as request_id,gen_random_uuid() as paid_id;
grant select on ak_wheel_test to authenticated;
insert into auth.users(id) select alice from ak_wheel_test union all select bob from ak_wheel_test;
select set_config('request.jwt.claim.sub',(select alice::text from ak_wheel_test),true);
set local role authenticated;
do $$ declare a jsonb;b jsonb;begin
 a:=public.ak_spin_wheel((select request_id from ak_wheel_test),false);b:=public.ak_spin_wheel((select request_id from ak_wheel_test),false);
 if not (b->>'duplicate')::boolean or a->'wallet'<>b->'wallet' or a->'inventory'<>b->'inventory' or (select count(*) from public.ak_wheel_receipts)<>1 or (a->>'chargedGems')::integer<>0 then raise exception 'Wheel duplicate/free failure';end if;
 begin perform public.ak_spin_wheel((select request_id from ak_wheel_test),true);raise exception 'conflict accepted' using errcode='XX000';exception when sqlstate '22023' then null;end;
 begin perform public.ak_spin_wheel((select paid_id from ak_wheel_test),false);raise exception 'cooldown bypassed' using errcode='XX000';exception when sqlstate 'P0001' then if sqlerrm<>'Free spin not ready' then raise;end if;end;
 begin update public.ak_wallets set gems=99999;raise exception 'wallet write permitted';exception when insufficient_privilege then null;end;
 begin insert into public.ak_wheel_receipts(uid,request_id,paid,result) values(auth.uid(),gen_random_uuid(),false,'{}');raise exception 'forged receipt accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
update public.ak_wheel_state set last_spin_at=clock_timestamp()-interval '3 seconds' where uid=(select alice from ak_wheel_test);
set local role authenticated;
do $$ declare a jsonb;b jsonb;before_gems bigint;expected_gems bigint;begin
 select gems into before_gems from public.ak_wallets where uid=auth.uid();
 a:=public.ak_spin_wheel((select paid_id from ak_wheel_test),true);b:=public.ak_spin_wheel((select paid_id from ak_wheel_test),true);
 if (a->>'chargedGems')::integer<>15 or not (b->>'duplicate')::boolean or a->'wallet'<>b->'wallet' or (select count(*) from public.ak_wheel_receipts)<>2 then raise exception 'Paid wheel/dedup failure';end if;
 expected_gems:=before_gems-15+(case when a->'prize'->>'type'='gems' then (a->'prize'->>'amount')::integer else 0 end);
 if (a->'wallet'->>'gems')::bigint<>expected_gems then raise exception 'Invalid gem debit';end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',(select bob::text from ak_wheel_test),true);
set local role authenticated;
do $$ begin if (select count(*) from public.ak_wheel_receipts)<>0 then raise exception 'Other owner receipts visible';end if;end $$;
reset role;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$ begin begin perform public.ak_wheel_status();raise exception 'anonymous allowed';exception when insufficient_privilege then null;end;end $$;
reset role;
rollback;
select 'PASS free/paid debit, idempotency, conflict, cooldown, RLS, direct-write/forged-receipt/anon denial; fixtures rolled back' as result;
