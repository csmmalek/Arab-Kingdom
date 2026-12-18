-- Idempotent round starts, offline retries cannot debit two hearts.
alter table public.ak_rounds add column request_id uuid;
create unique index ak_round_start_intent on public.ak_rounds(uid,request_id);
drop function public.ak_begin_round(int);
create function public.ak_begin_round(p_level int,p_request_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();w public.ak_wallets%rowtype;r public.ak_rounds%rowtype;gained int;
begin
 if u is null or not exists(select 1 from public.ak_profiles where uid=u and not banned) then raise exception 'Authentication required' using errcode='42501';end if;
 if p_request_id is null then raise exception 'Request ID required' using errcode='22023';end if;
 select * into w from public.ak_wallets where uid=u for update;
 select * into r from public.ak_rounds where uid=u and request_id=p_request_id;
 if found then
 if r.level is distinct from p_level or r.settled or r.created_at<now()-interval '24 hours' then raise exception 'Request conflict' using errcode='22023';end if;
 else
 if p_level is null or p_level not between 1 and least(500,w.level) then raise exception 'Level locked' using errcode='22023';end if;
 if exists(select 1 from public.ak_rounds where uid=u and created_at>now()-interval '2 seconds') then raise exception 'Wait before starting again';end if;
 gained:=floor(extract(epoch from(now()-w.life_at))/1500)::int;
 if w.lives<5 and gained>0 then w.lives:=least(5,w.lives+gained);w.life_at:=w.life_at+make_interval(secs=>gained*1500);end if;
 if w.lives<=0 then raise exception 'No lives';end if;
 if w.lives=5 then w.life_at:=now();end if;
 update public.ak_wallets set lives=w.lives-1,life_at=w.life_at where uid=u;
 insert into public.ak_rounds(uid,level,seed,request_id) values(u,p_level,floor(random()*2147483647)::bigint,p_request_id) returning * into r;
 end if;
 return jsonb_build_object('id',r.id,'uid',u,'level',p_level,'seed',r.seed,'inventory',(select jsonb_build_object('hammer',hammer,'arrow',arrow,'cannon',cannon,'shuffle',shuffle) from public.ak_inventory where uid=u));
end $$;
revoke all on function public.ak_begin_round(int,uuid) from public,anon;
grant execute on function public.ak_begin_round(int,uuid) to authenticated;
create table public.ak_gem_packs(id text primary key,gems int not null check(gems>0),cents int not null check(cents>0),active boolean not null default true);
insert into public.ak_gem_packs values('g1000',1000,99,true),('g5500',5500,449,true),('g12000',12000,899,true),('g26000',26000,1799,true),('g70000',70000,4499,true),('g150000',150000,8999,true);
create table public.ak_gem_orders(id uuid primary key,uid uuid not null references public.ak_profiles(uid),pack text not null references public.ak_gem_packs(id),gems int not null,cents int not null,phone text not null check(phone ~ '^\+?[0-9]{7,18}$'),status text not null default 'pending' check(status in ('pending','approved','rejected')),reviewer uuid references public.ak_profiles(uid),created_at timestamptz not null default now(),reviewed_at timestamptz);
create table public.ak_admin_audit(id uuid primary key,actor uuid not null references public.ak_profiles(uid),target uuid references public.ak_profiles(uid),operation text not null,data jsonb not null,created_at timestamptz not null default now());
do $$ declare t text;begin foreach t in array array['ak_gem_packs','ak_gem_orders','ak_admin_audit'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);end loop;end $$;
create function public.ak_weekly_score() returns trigger language plpgsql security definer set search_path='' as $$
declare delta int;
begin
 if new.season ~ '^[0-9]{4}-[0-9]{2}$' then
 delta:=new.points-case when tg_op='UPDATE' then old.points else 0 end;
 if delta>0 then insert into public.ak_event_scores values(new.uid,new.clan_id,'W'||to_char(now() at time zone 'UTC','IYYY-IW'),delta) on conflict(uid,clan_id,season) do update set points=public.ak_event_scores.points+excluded.points;end if;
 end if;return new;
end $$;
revoke all on function public.ak_weekly_score() from public,anon,authenticated;
create trigger ak_event_weekly after insert or update on public.ak_event_scores for each row execute function public.ak_weekly_score();
alter function public.ak_community(text,jsonb) rename to ak_community_v2;
revoke all on function public.ak_community_v2(text,jsonb) from public,anon,authenticated;
create function public.ak_community(p_op text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();mine uuid;result jsonb;pack public.ak_gem_packs%rowtype;o public.ak_gem_orders%rowtype;admin_ok boolean;month text;total int;own int;tier int;threshold int;target_id uuid;request uuid;v text;
begin
 if u is null or not exists(select 1 from public.ak_profiles where uid=u and not banned) then raise exception 'Authentication required' using errcode='42501';end if;
 select exists(select 1 from public.ak_admins where uid=u) into admin_ok;
 select clan_id into mine from public.ak_members where uid=u;
 if p_op in ('createClan','joinClan','requestJoin') and not coalesce((select (settings->>'clansEnabled')::boolean from public.ak_public_config where id),true) then raise exception 'Alliances disabled';end if;
 if p_op='packs' then select jsonb_agg(to_jsonb(p)) into result from public.ak_gem_packs p where active;return coalesce(result,'[]');
 elsif p_op='order' then
 perform 1 from public.ak_wallets where uid=u for update;
 request:=(p_data->>'id')::uuid;if request is null then raise exception 'Request ID required' using errcode='22023';end if;
 select * into o from public.ak_gem_orders where id=request;
 if found then
 if o.uid<>u or o.pack<>p_data->>'packId' or o.phone<>p_data->>'phone' then raise exception 'Request conflict' using errcode='22023';end if;
 else
 select * into pack from public.ak_gem_packs where id=p_data->>'packId' and active;if not found then raise exception 'Pack not available';end if;
 if (select count(*) from public.ak_gem_orders where uid=u and status='pending')>=5 then raise exception 'Pending order limit';end if;
 insert into public.ak_gem_orders(id,uid,pack,gems,cents,phone) values(request,u,pack.id,pack.gems,pack.cents,p_data->>'phone') returning * into o;
 end if;return to_jsonb(o)||jsonb_build_object('orderId',o.id,'packId',o.pack,'usd',o.cents/100.0);
 elsif p_op in ('orders','adminOrders') then
 if p_op='adminOrders' and not admin_ok then raise exception 'Admin required' using errcode='42501';end if;
 select coalesce(jsonb_agg(x),'[]') into result from (select o.*,p.name from public.ak_gem_orders o join public.ak_profiles p using(uid) where p_op='adminOrders' or o.uid=u order by o.created_at desc limit 50)x;return result;
 elsif p_op='reviewOrder' then
 if not admin_ok then raise exception 'Admin required' using errcode='42501';end if;
 request:=coalesce(p_data->>'id',p_data->>'orderId')::uuid;
 select uid into target_id from public.ak_gem_orders where id=request;
 perform 1 from public.ak_wallets where uid=target_id for update;
 select * into o from public.ak_gem_orders where id=request for update;if not found then raise exception 'Order not found';end if;
 if p_data->>'decision' not in ('approved','rejected') then raise exception 'Invalid decision' using errcode='22023';end if;
 if o.status='pending' then
 if p_data->>'decision'='approved' then update public.ak_wallets set gems=gems+o.gems where uid=o.uid;end if;
 update public.ak_gem_orders set status=p_data->>'decision',reviewer=u,reviewed_at=now() where id=o.id;
 insert into public.ak_admin_audit values(gen_random_uuid(),u,o.uid,'reviewOrder',jsonb_build_object('order',o.id,'decision',p_data->>'decision'),now());
 elsif o.status<>p_data->>'decision' then raise exception 'Order already reviewed';end if;return '{}';
 elsif p_op='adminPlayers' then
 if not admin_ok then raise exception 'Admin required' using errcode='42501';end if;
 select coalesce(jsonb_agg(x),'[]') into result from (select p.uid,p.name,p.player_id as "playerId",p.banned,w.coins,w.gems,w.stars,w.level from public.ak_profiles p join public.ak_wallets w using(uid) where coalesce(p_data->>'search','')='' or p.player_id::text=p_data->>'search' or p.name ilike '%'||left(p_data->>'search',24)||'%' order by p.created_at desc limit 50)x;return result;
 elsif p_op='adminCatalog' then
 if not admin_ok then raise exception 'Admin required' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(c)),'[]') into result from public.ak_shop_catalog c;return result;
 elsif p_op='adminCatalogSave' then
 if not admin_ok then raise exception 'Admin required' using errcode='42501';end if;
 if (p_data->>'cost')::int not between 0 and 1000000 then raise exception 'Invalid cost';end if;
 update public.ak_shop_catalog set cost=(p_data->>'cost')::int,active=(p_data->>'active')::boolean where id=p_data->>'id';
 insert into public.ak_admin_audit values(gen_random_uuid(),u,null,p_op,p_data,now());return '{}';
 elsif p_op='adminAdjust' then
 if not admin_ok then raise exception 'Admin required' using errcode='42501';end if;
 request:=(p_data->>'id')::uuid;target_id:=(p_data->>'targetUid')::uuid;
 if request is null or abs((p_data->>'coins')::bigint)>1000000 or abs((p_data->>'gems')::bigint)>1000000 or char_length(p_data->>'reason') not between 3 and 160 then raise exception 'Invalid adjustment';end if;
 perform 1 from public.ak_wallets where uid=target_id for update;
 if exists(select 1 from public.ak_admin_audit where id=request) then
 if not exists(select 1 from public.ak_admin_audit where id=request and actor=u and target=target_id and data=p_data and operation=p_op) then raise exception 'Request conflict';end if;return '{}';end if;
 update public.ak_wallets set coins=coins+(p_data->>'coins')::bigint,gems=gems+(p_data->>'gems')::bigint where uid=target_id;
 insert into public.ak_admin_audit values(request,u,target_id,p_op,p_data,now());return '{}';
 elsif p_op='adminTransactions' then
 if not admin_ok then raise exception 'Admin required' using errcode='42501';end if;
 select coalesce(jsonb_agg(x),'[]') into result from (select * from public.ak_admin_audit order by created_at desc limit 50)x;return result;
 elsif p_op in ('events','eventClaim') then
 if mine is null then return jsonb_build_object('clanId',null,'rows','[]'::jsonb,'points',0,'own',0,'claimed','[]'::jsonb);end if;
 month:=case when p_data->>'period'='weekly' then 'W'||to_char(now() at time zone 'UTC','IYYY-IW') else to_char(now() at time zone 'UTC','YYYY-MM') end;
 if p_op='eventClaim' then
 perform 1 from public.ak_wallets where uid=u for update;
 tier:=(p_data->>'tier')::int;if tier is null or tier not between 1 and 5 then raise exception 'Invalid tier';end if;
 threshold:=(case when p_data->>'period'='weekly' then array[200,600,1200,2400,4000] else array[500,1500,3000,6000,10000] end)[tier];
 select coalesce(sum(points),0),coalesce(sum(points) filter(where uid=u),0) into total,own from public.ak_event_scores where clan_id=mine and season=month;
 if total<threshold or own<=0 then raise exception 'Tier not available';end if;
 insert into public.ak_event_claims values(u,month,tier) on conflict do nothing;
 if found then update public.ak_wallets set coins=coins+tier*100,gems=gems+tier*2 where uid=u;end if;
 end if;
 select coalesce(sum(points),0),coalesce(sum(points) filter(where uid=u),0) into total,own from public.ak_event_scores where clan_id=mine and season=month;
 return jsonb_build_object('clanId',mine,'period',month,'points',total,'own',own,'claimed',(select coalesce(jsonb_agg(tier),'[]') from public.ak_event_claims where uid=u and season=month),'rows',(select coalesce(jsonb_agg(x),'[]') from (select p.name,e.points from public.ak_event_scores e join public.ak_profiles p using(uid) where e.clan_id=mine and e.season=month order by e.points desc limit 50)x));
 end if;
 return public.ak_community_v2(p_op,p_data);
end $$;
revoke all on function public.ak_community(text,jsonb) from public,anon;
grant execute on function public.ak_community(text,jsonb) to authenticated;
alter function public.ak_player_profile() rename to ak_player_profile_v2;
revoke all on function public.ak_player_profile_v2() from public,anon,authenticated;
create function public.ak_player_profile() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();w public.ak_wallets%rowtype;gained int;result jsonb;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501';end if;
 select * into w from public.ak_wallets where uid=u for update;
 gained:=floor(extract(epoch from(now()-w.life_at))/1500)::int;
 if w.lives<5 and gained>0 then update public.ak_wallets set lives=least(5,lives+gained),life_at=case when lives+gained>=5 then now() else life_at+make_interval(secs=>gained*1500) end where uid=u returning * into w;end if;
 result:=public.ak_player_profile_v2();
 return result||jsonb_build_object('lifeAt',floor(extract(epoch from w.life_at)*1000),'clanId',(select clan_id from public.ak_members where uid=u),'clanRole',(select role from public.ak_members where uid=u),'cosmetic',coalesce((select equipped from public.ak_collection_state where uid=u),''));
end $$;
revoke all on function public.ak_player_profile() from public,anon;
grant execute on function public.ak_player_profile() to authenticated;
notify pgrst,'reload schema';
