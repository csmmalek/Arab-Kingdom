-- Additive earned-chest vault. Existing purchases, card rarities and hearts are untouched.
-- Five finite, guaranteed milestone rewards, not randomized paid loot boxes.
create table public.ak_vault_accounts(
 uid uuid primary key references public.ak_profiles(uid) on delete cascade,
 keys_spent integer not null default 0 check(keys_spent>=0)
);
create table public.ak_vault_chests(
 uid uuid not null references public.ak_profiles(uid) on delete cascade,
 tier integer not null check(tier between 1 and 5),
 unlock_at timestamptz,opened_at timestamptz,
 primary key(uid,tier)
);
create table public.ak_vault_receipts(
 uid uuid not null references public.ak_profiles(uid) on delete cascade,
 request_id uuid not null,tier integer not null check(tier between 1 and 5),
 action text not null check(action in ('start','key','claim')),result jsonb not null,
 created_at timestamptz not null default now(),primary key(uid,request_id)
);
alter table public.ak_vault_accounts enable row level security;
alter table public.ak_vault_chests enable row level security;
alter table public.ak_vault_receipts enable row level security;
revoke all on public.ak_vault_accounts,public.ak_vault_chests,public.ak_vault_receipts from public,anon,authenticated;
grant select on public.ak_vault_accounts,public.ak_vault_chests,public.ak_vault_receipts to authenticated;
create policy ak_vault_account_owner on public.ak_vault_accounts for select to authenticated using(uid=(select auth.uid()));
create policy ak_vault_chest_owner on public.ak_vault_chests for select to authenticated using(uid=(select auth.uid()));
create policy ak_vault_receipt_owner on public.ak_vault_receipts for select to authenticated using(uid=(select auth.uid()));

create function public.ak_vault_catalog() returns table(tier integer,rarity text,wins integer,seconds integer,rewards jsonb)
language sql immutable set search_path='' as $$
 values (1,'COMMON',5,300,'{"coins":150}'::jsonb),
 (2,'RARE',15,1800,'{"coins":400,"hammer":1}'::jsonb),
 (3,'EPIC',30,7200,'{"coins":800,"gems":5,"arrow":1}'::jsonb),
 (4,'LEGENDARY',50,14400,'{"coins":1500,"gems":10,"cannon":1}'::jsonb),
 (5,'MYTHICAL',75,28800,'{"coins":2500,"gems":20,"shuffle":2}'::jsonb)
$$;

create function public.ak_vault_state() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();n integer;spent integer;items jsonb;
begin
 perform public.ak_require_active();
 perform public.ak_shop_state();
 -- Global wallet lock order matches purchases/settlement and all vault actions.
 perform 1 from public.ak_wallets w where w.uid=u for update;
 insert into public.ak_vault_accounts(uid) values(u) on conflict do nothing;
 select count(*)::integer into n from public.ak_level_results r where r.uid=u;
 insert into public.ak_vault_chests(uid,tier) select u,c.tier from public.ak_vault_catalog() c where c.wins<=n on conflict do nothing;
 select a.keys_spent into spent from public.ak_vault_accounts a where a.uid=u;
 select jsonb_agg(jsonb_build_object('tier',c.tier,'rarity',c.rarity,'wins',c.wins,'seconds',c.seconds,'rewards',c.rewards,
 'earned',v.uid is not null,'unlockAt',v.unlock_at,'openedAt',v.opened_at) order by c.tier) into items
 from public.ak_vault_catalog() c left join public.ak_vault_chests v on v.uid=u and v.tier=c.tier;
 return jsonb_build_object('uid',u,'serverNow',clock_timestamp(),'verifiedWins',n,'keys',greatest(0,n/10-spent),'chests',items);
end $$;

create function public.ak_vault_action(p_request_id uuid,p_tier integer,p_action text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();v public.ak_vault_chests%rowtype;prior public.ak_vault_receipts%rowtype;
 c record;s jsonb;reward jsonb:='{}';answer jsonb;stamp timestamptz;
begin
 perform public.ak_require_active();
 if p_request_id is null or p_tier is null or p_tier not between 1 and 5 or p_action is null or p_action not in ('start','key','claim') then
 raise exception 'Invalid vault request' using errcode='22023';end if;
 s:=public.ak_vault_state(); -- serializes this account on its wallet lock
 select * into prior from public.ak_vault_receipts r where r.uid=u and r.request_id=p_request_id;
 if found then
  if prior.tier<>p_tier or prior.action<>p_action then raise exception 'Vault request conflict' using errcode='22023';end if;
  return prior.result||'{"duplicate":true}'::jsonb;
 end if;
 select * into v from public.ak_vault_chests v0 where v0.uid=u and v0.tier=p_tier for update;
 if not found then raise exception 'Chest locked' using errcode='P0001';end if;
 if v.opened_at is not null then raise exception 'Chest already opened' using errcode='P0001';end if;
 select * into c from public.ak_vault_catalog() c0 where c0.tier=p_tier;
 stamp:=clock_timestamp();
 if p_action='start' then
  if v.unlock_at is not null then raise exception 'Chest timer already started' using errcode='P0001';end if;
  if exists(select 1 from public.ak_vault_chests x where x.uid=u and x.opened_at is null and x.unlock_at is not null and x.unlock_at>stamp) then
   raise exception 'Another chest is unlocking' using errcode='P0001';end if;
  update public.ak_vault_chests set unlock_at=stamp+make_interval(secs=>c.seconds) where uid=u and tier=p_tier;
 else
  if p_action='key' then
   if (s->>'keys')::integer<1 then raise exception 'No chest keys' using errcode='P0001';end if;
   update public.ak_vault_accounts set keys_spent=keys_spent+1 where uid=u;
  elsif v.unlock_at is null or v.unlock_at>stamp then raise exception 'Chest not ready' using errcode='P0001';
  end if;
  reward:=c.rewards;
  update public.ak_vault_chests set opened_at=stamp where uid=u and tier=p_tier;
  update public.ak_wallets set coins=coins+coalesce((reward->>'coins')::bigint,0),gems=gems+coalesce((reward->>'gems')::bigint,0),updated_at=stamp where uid=u;
  update public.ak_inventory set hammer=hammer+coalesce((reward->>'hammer')::integer,0),arrow=arrow+coalesce((reward->>'arrow')::integer,0),cannon=cannon+coalesce((reward->>'cannon')::integer,0),shuffle=shuffle+coalesce((reward->>'shuffle')::integer,0) where uid=u;
 end if;
 answer:=jsonb_build_object('uid',u,'requestId',p_request_id,'tier',p_tier,'action',p_action,'rewards',reward,'duplicate',false);
 insert into public.ak_vault_receipts(uid,request_id,tier,action,result) values(u,p_request_id,p_tier,p_action,answer);
 return answer;
end $$;
revoke all on function public.ak_vault_catalog(),public.ak_vault_state(),public.ak_vault_action(uuid,integer,text) from public,anon;
grant execute on function public.ak_vault_catalog(),public.ak_vault_state(),public.ak_vault_action(uuid,integer,text) to authenticated;
