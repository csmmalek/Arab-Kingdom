-- Atomic new-project commerce. No client balance/inventory writes or real-money crediting.
create table public.ak_inventory (
 uid uuid primary key references public.ak_profiles(uid) on delete cascade,
 hammer integer not null default 0 check(hammer>=0),arrow integer not null default 0 check(arrow>=0),
 cannon integer not null default 0 check(cannon>=0),shuffle integer not null default 0 check(shuffle>=0)
);
create table public.ak_shop_catalog (
 id text primary key,currency text not null check(currency in ('coins','gems')),
 cost integer not null check(cost>0),rewards jsonb not null check(jsonb_typeof(rewards)='object'),active boolean not null default true
);
create table public.ak_purchase_receipts (
 uid uuid not null references public.ak_profiles(uid) on delete cascade,
 request_id uuid not null,item_id text not null,currency text not null,cost integer not null,rewards jsonb not null,
 created_at timestamptz not null default now(),primary key(uid,request_id)
);
alter table public.ak_wallets add column last_purchase_at timestamptz;
alter table public.ak_inventory enable row level security;
alter table public.ak_shop_catalog enable row level security;
alter table public.ak_purchase_receipts enable row level security;
revoke all on public.ak_inventory,public.ak_shop_catalog,public.ak_purchase_receipts from anon,authenticated;
grant select on public.ak_inventory,public.ak_shop_catalog,public.ak_purchase_receipts to authenticated;
create policy ak_inventory_owner on public.ak_inventory for select to authenticated using(uid=(select auth.uid()));
create policy ak_catalog_read on public.ak_shop_catalog for select to authenticated using(active);
create policy ak_receipt_owner on public.ak_purchase_receipts for select to authenticated using(uid=(select auth.uid()));
insert into public.ak_shop_catalog(id,currency,cost,rewards) values
('coin:c500','gems',10,'{"coins":500}'::jsonb),
('coin:c1500','gems',25,'{"coins":1500}'::jsonb),
('coin:c4000','gems',60,'{"coins":4000}'::jsonb),
('coin:c10000','gems',140,'{"coins":10000}'::jsonb),
('coin:c25000','gems',325,'{"coins":25000}'::jsonb),
('coin:c60000','gems',720,'{"coins":60000}'::jsonb),
('tool:hammer','coins',300,'{"hammer":1}'::jsonb),
('tool:arrow','coins',400,'{"arrow":1}'::jsonb),
('tool:cannon','coins',600,'{"cannon":1}'::jsonb),
('tool:shuffle','coins',200,'{"shuffle":1}'::jsonb),
('chest:snow','coins',1200,'{"gems":12,"hammer":1}'::jsonb),
('chest:royal','gems',60,'{"coins":3000,"hammer":2,"arrow":1}'::jsonb),
('chest:treasure','gems',150,'{"coins":9000,"hammer":3,"arrow":2,"cannon":1,"shuffle":2}'::jsonb);
create function public.ak_shop_state() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();result jsonb;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501';end if;
 perform public.ak_init_player();
 insert into public.ak_inventory(uid) values(u) on conflict(uid) do nothing;
 select jsonb_build_object('uid',u,'wallet',jsonb_build_object('coins',w.coins,'gems',w.gems),'inventory',jsonb_build_object('hammer',i.hammer,'arrow',i.arrow,'cannon',i.cannon,'shuffle',i.shuffle))
 into result from public.ak_wallets w join public.ak_inventory i using(uid) where w.uid=u;
 return result;
end $$;
create function public.ak_purchase(p_request_id uuid,p_item_id text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();w public.ak_wallets%rowtype;item public.ak_shop_catalog%rowtype;receipt public.ak_purchase_receipts%rowtype;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_request_id is null or p_item_id is null then raise exception 'Invalid request' using errcode='22023';end if;
 perform public.ak_shop_state();
 select * into w from public.ak_wallets where uid=u for update;
 select * into receipt from public.ak_purchase_receipts where uid=u and request_id=p_request_id;
 if found then
  if receipt.item_id<>p_item_id then raise exception 'Request ID conflicts with a different item' using errcode='22023';end if;
  return jsonb_build_object('requestId',receipt.request_id,'itemId',receipt.item_id,'currency',receipt.currency,'cost',receipt.cost,'rewards',receipt.rewards,'duplicate',true);
 end if;
 select * into item from public.ak_shop_catalog where id=p_item_id and active;
 if not found then raise exception 'Unknown item' using errcode='22023';end if;
 if w.last_purchase_at is not null and clock_timestamp()-w.last_purchase_at<interval '500 milliseconds' then raise exception 'Please wait before another purchase' using errcode='P0001';end if;
 if (item.currency='coins' and w.coins<item.cost) or (item.currency='gems' and w.gems<item.cost) then raise exception 'Insufficient funds' using errcode='P0001';end if;
 update public.ak_wallets set
 coins=coins-case when item.currency='coins' then item.cost else 0 end+coalesce((item.rewards->>'coins')::bigint,0),
 gems=gems-case when item.currency='gems' then item.cost else 0 end+coalesce((item.rewards->>'gems')::bigint,0),
 updated_at=now(),last_purchase_at=clock_timestamp() where uid=u;
 update public.ak_inventory set hammer=hammer+coalesce((item.rewards->>'hammer')::integer,0),arrow=arrow+coalesce((item.rewards->>'arrow')::integer,0),cannon=cannon+coalesce((item.rewards->>'cannon')::integer,0),shuffle=shuffle+coalesce((item.rewards->>'shuffle')::integer,0) where uid=u;
 insert into public.ak_purchase_receipts(uid,request_id,item_id,currency,cost,rewards) values(u,p_request_id,item.id,item.currency,item.cost,item.rewards);
 return jsonb_build_object('requestId',p_request_id,'itemId',item.id,'currency',item.currency,'cost',item.cost,'rewards',item.rewards,'duplicate',false);
end $$;
revoke all on function public.ak_shop_state(),public.ak_purchase(uuid,text) from public,anon;
grant execute on function public.ak_shop_state(),public.ak_purchase(uuid,text) to authenticated;
