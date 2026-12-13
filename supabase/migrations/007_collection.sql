create table public.ak_cards(uid uuid not null references public.ak_profiles(uid) on delete cascade,card int not null check(card between 1 and 72),copies int not null default 1 check(copies>0),primary key(uid,card));
create table public.ak_collection_state(uid uuid primary key references public.ak_profiles(uid) on delete cascade,dust int not null default 0 check(dust>=0),sets int[] not null default '{}',season text not null default to_char(now() at time zone 'UTC','YYYY-MM'),points int not null default 0 check(points>=0),tiers int[] not null default '{}',cosmetics text[] not null default '{}',equipped text not null default '');
create table public.ak_collection_receipts(uid uuid not null references public.ak_profiles(uid) on delete cascade,id uuid not null,operation text not null,payload jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(uid,id));
do $$ declare t text;begin foreach t in array array['ak_cards','ak_collection_state','ak_collection_receipts'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);end loop;end $$;
create function public.ak_collection(p_op text default 'state',p_data jsonb default '{}',p_request_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();s public.ak_collection_state%rowtype;r public.ak_collection_receipts%rowtype;result jsonb;cards jsonb;kind text;currency text;qty int;cost int;rarity int;roll int;chosen int;out_cards int[]:='{}';i int;target int;balance bigint;
begin
 if u is null or not exists(select 1 from public.ak_profiles where uid=u and not banned) then raise exception 'Authentication required' using errcode='42501';end if;
 perform 1 from public.ak_wallets where uid=u for update;
 insert into public.ak_collection_state(uid) values(u) on conflict do nothing;
 select * into s from public.ak_collection_state where uid=u for update;
 if s.season<>to_char(now() at time zone 'UTC','YYYY-MM') then update public.ak_collection_state set season=to_char(now() at time zone 'UTC','YYYY-MM'),points=0,tiers='{}' where uid=u returning * into s;end if;
 if p_op='state' then
 select coalesce(jsonb_object_agg(card,copies),'{}') into cards from public.ak_cards where uid=u;
 return to_jsonb(s)-'uid'||jsonb_build_object('uid',u,'cards',cards,'wallet',(select jsonb_build_object('coins',coins,'gems',gems) from public.ak_wallets where uid=u));
 end if;
 if p_request_id is null then raise exception 'Request ID required' using errcode='22023';end if;
 select * into r from public.ak_collection_receipts where uid=u and id=p_request_id;
 if found then if r.operation<>p_op or r.payload<>p_data then raise exception 'Request conflict' using errcode='22023';end if;return r.result||'{"duplicate":true}';end if;
 if p_op='pack' then
 kind:=p_data->>'kind';currency:=p_data->>'currency';qty:=(p_data->>'quantity')::int;
 if kind is null or kind not in ('silver','gold','royal') or currency is null or currency not in ('gems','dust') or qty is null or qty not in (1,5) then raise exception 'Invalid pack' using errcode='22023';end if;
 cost:=case kind when 'silver' then 20 when 'gold' then 40 else 80 end*qty;
 if currency='gems' then select gems into balance from public.ak_wallets where uid=u;if balance<cost then raise exception 'Insufficient funds';end if;update public.ak_wallets set gems=gems-cost where uid=u;
 else if s.dust<cost then raise exception 'Insufficient stars';end if;update public.ak_collection_state set dust=dust-cost where uid=u;end if;
 for i in 1..qty loop
 roll:=floor(random()*100)::int;
 rarity:=case when roll<case kind when 'silver' then 80 when 'gold' then 60 else 40 end then 1 when roll<case kind when 'silver' then 98 when 'gold' then 90 else 75 end then 2 else 3 end;
 chosen:=floor(random()*12)::int*6+case rarity when 1 then 1+floor(random()*3)::int when 2 then 4+floor(random()*2)::int else 6 end;
 if exists(select 1 from public.ak_cards where uid=u and card=chosen) then update public.ak_collection_state set dust=dust+rarity where uid=u;end if;
 insert into public.ak_cards values(u,chosen,1) on conflict(uid,card) do update set copies=public.ak_cards.copies+1;
 out_cards:=array_append(out_cards,chosen);
 end loop;
 result:=jsonb_build_object('cards',out_cards,'cost',cost,'currency',currency);
 elsif p_op='set' then
 target:=(p_data->>'set')::int;if target is null or target not between 1 and 12 then raise exception 'Invalid set' using errcode='22023';end if;
 if target=any(s.sets) or (select count(*) from public.ak_cards where uid=u and card between (target-1)*6+1 and target*6)<6 then raise exception 'Set not available';end if;
 update public.ak_collection_state set sets=array_append(sets,target),cosmetics=case when cardinality(sets)=11 then array_append(cosmetics,'album_crown') else cosmetics end where uid=u;
 update public.ak_wallets set coins=coins+500,gems=gems+20 where uid=u;result:='{"coins":500,"gems":20}';
 elsif p_op='tier' then
 target:=(p_data->>'tier')::int;if target is null or target not between 1 and 50 then raise exception 'Invalid tier' using errcode='22023';end if;
 if target=any(s.tiers) or s.points<target*100 then raise exception 'Tier not available';end if;
 update public.ak_collection_state set tiers=array_append(tiers,target),cosmetics=case when target=50 then array_append(cosmetics,'season_royal') else cosmetics end where uid=u;
 update public.ak_wallets set coins=coins+100,gems=gems+case when target%5=0 then 5 else 0 end where uid=u;
 if target%10=0 then update public.ak_inventory set hammer=hammer+1 where uid=u;end if;
 result:=jsonb_build_object('coins',100,'gems',case when target%5=0 then 5 else 0 end,'hammer',case when target%10=0 then 1 else 0 end,'cosmetic',case when target=50 then 'season_royal' else '' end);
 elsif p_op='equip' then
 kind:=p_data->>'cosmetic';if kind is null or (kind<>'' and not kind=any(s.cosmetics)) then raise exception 'Cosmetic not owned';end if;
 update public.ak_collection_state set equipped=kind where uid=u;result:=jsonb_build_object('equipped',kind);
 else raise exception 'Invalid operation' using errcode='22023';end if;
 result:=result||jsonb_build_object('uid',u,'requestId',p_request_id,'operation',p_op,'duplicate',false);
 insert into public.ak_collection_receipts values(u,p_request_id,p_op,p_data,result,now());return result;
end $$;
revoke all on function public.ak_collection(text,jsonb,uuid) from public,anon;
grant execute on function public.ak_collection(text,jsonb,uuid) to authenticated;
notify pgrst,'reload schema';
