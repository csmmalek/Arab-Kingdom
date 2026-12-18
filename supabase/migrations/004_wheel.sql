-- Atomic Supabase wheel. Additive; does not import, reset or merge Firebase/local balances.
create table public.ak_wheel_state (
 uid uuid primary key references public.ak_profiles(uid) on delete cascade,
 last_free_at timestamptz, last_spin_at timestamptz
);
create table public.ak_wheel_receipts (
 uid uuid not null references public.ak_profiles(uid) on delete cascade,
 request_id uuid not null, paid boolean not null, result jsonb not null,
 created_at timestamptz not null default now(),primary key(uid,request_id)
);
alter table public.ak_wheel_state enable row level security;
alter table public.ak_wheel_receipts enable row level security;
revoke all on public.ak_wheel_state,public.ak_wheel_receipts from anon,authenticated;
grant select on public.ak_wheel_state,public.ak_wheel_receipts to authenticated;
create policy ak_wheel_owner_state on public.ak_wheel_state for select to authenticated using(uid=(select auth.uid()));
create policy ak_wheel_owner_receipts on public.ak_wheel_receipts for select to authenticated using(uid=(select auth.uid()));
create function public.ak_wheel_status() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();s jsonb;free_at timestamptz;l integer;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501';end if;
 s:=public.ak_shop_state();
 insert into public.ak_wheel_state(uid) values(u) on conflict(uid) do nothing;
 select last_free_at+interval '4 hours' into free_at from public.ak_wheel_state where uid=u;
 select lives into l from public.ak_wallets where uid=u;
 return s||jsonb_build_object('wallet',(s->'wallet')||jsonb_build_object('lives',l),'nextFreeAt',coalesce(extract(epoch from free_at)*1000,0),'serverNow',extract(epoch from clock_timestamp())*1000);
end $$;
create function public.ak_spin_wheel(p_request_id uuid,p_paid boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();w public.ak_wallets%rowtype;s public.ak_wheel_state%rowtype;receipt public.ak_wheel_receipts%rowtype;
 at_time timestamptz;charge integer:=0;roll integer;idx integer;prize jsonb;result jsonb;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_request_id is null or p_paid is null then raise exception 'Invalid request' using errcode='22023';end if;
 perform public.ak_wheel_status();
 -- Same row lock order as ak_purchase: wallet first, then feature state.
 select * into w from public.ak_wallets where uid=u for update;
 select * into s from public.ak_wheel_state where uid=u for update;
 select * into receipt from public.ak_wheel_receipts where uid=u and request_id=p_request_id;
 if found then
  if receipt.paid<>p_paid then raise exception 'Request conflict' using errcode='22023';end if;
  return receipt.result||public.ak_wheel_status()||jsonb_build_object('duplicate',true);
 end if;
 at_time:=clock_timestamp();
 if s.last_free_at is not null and at_time<s.last_free_at+interval '4 hours' then
  if not p_paid then raise exception 'Free spin not ready' using errcode='P0001';end if;
  charge:=15;
 end if;
 if w.gems<charge then raise exception 'Insufficient funds' using errcode='P0001';end if;
 if s.last_spin_at is not null and at_time<s.last_spin_at+interval '2 seconds' then raise exception 'Please wait before another spin' using errcode='P0001';end if;
 -- Server-only weighted draw, weights [22,18,20,8,14,10,6,2]. No client prize input.
 roll:=floor(pg_catalog.random()*100)::integer;
 idx:=case when roll<22 then 0 when roll<40 then 1 when roll<60 then 2 when roll<68 then 3 when roll<82 then 4 when roll<92 then 5 when roll<98 then 6 else 7 end;
 prize:=( '[{"id":"coins150","type":"coins","amount":150},{"id":"gems5","type":"gems","amount":5},{"id":"coins250","type":"coins","amount":250},{"id":"hammer","type":"booster","booster":"hammer","amount":1},{"id":"coins500","type":"coins","amount":500},{"id":"gems15","type":"gems","amount":15},{"id":"lives","type":"lives","amount":3},{"id":"royal","type":"gems","amount":50}]'::jsonb )->idx;
 update public.ak_wallets set
 coins=coins+case when prize->>'type'='coins' then (prize->>'amount')::integer when idx=6 and lives=5 then 120 else 0 end,
 gems=gems-charge+case when prize->>'type'='gems' then (prize->>'amount')::integer else 0 end,
 lives=case when idx=6 then least(5,lives+3) else lives end,updated_at=at_time where uid=u;
 if idx=3 then update public.ak_inventory set hammer=hammer+1 where uid=u;end if;
 update public.ak_wheel_state set last_spin_at=at_time,last_free_at=case when charge=0 then at_time else last_free_at end where uid=u;
 result:=jsonb_build_object('requestId',p_request_id,'paid',p_paid,'prizeIndex',idx,'prize',prize,'chargedGems',charge,'livesCompensation',case when idx=6 and w.lives=5 then 120 else 0 end,'duplicate',false);
 insert into public.ak_wheel_receipts(uid,request_id,paid,result) values(u,p_request_id,p_paid,result);
 return result||public.ak_wheel_status();
end $$;
revoke all on function public.ak_wheel_status(),public.ak_spin_wheel(uuid,boolean) from public,anon;
grant execute on function public.ak_wheel_status(),public.ak_spin_wheel(uuid,boolean) to authenticated;

notify pgrst, 'reload schema';
