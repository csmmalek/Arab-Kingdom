alter table public.ak_wallets add column life_at timestamptz not null default now();
create table public.ak_rounds(id uuid primary key default gen_random_uuid(),uid uuid not null references public.ak_profiles(uid) on delete cascade,level int not null check(level between 1 and 500),seed bigint not null,created_at timestamptz not null default now(),settled boolean not null default false,result jsonb);
create table public.ak_level_results(uid uuid not null references public.ak_profiles(uid) on delete cascade,level int not null,stars int not null check(stars between 1 and 3),primary key(uid,level));
create table public.ak_season_levels(uid uuid not null references public.ak_profiles(uid) on delete cascade,season text not null,level int not null,primary key(uid,season,level));
create table public.ak_event_scores(uid uuid not null references public.ak_profiles(uid) on delete cascade,clan_id uuid not null references public.ak_clans(id) on delete cascade,season text not null,points int not null default 0 check(points>=0),primary key(uid,clan_id,season));
create table public.ak_event_claims(uid uuid not null references public.ak_profiles(uid) on delete cascade,season text not null,tier int not null check(tier between 1 and 5),primary key(uid,season,tier));
do $$ declare t text;begin foreach t in array array['ak_rounds','ak_level_results','ak_season_levels','ak_event_scores','ak_event_claims'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);end loop;end $$;
create function public.ak_begin_round(p_level int) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();w public.ak_wallets%rowtype;r public.ak_rounds%rowtype;gained int;
begin
 if u is null or not exists(select 1 from public.ak_profiles where uid=u and not banned) then raise exception 'Authentication required' using errcode='42501';end if;
 select * into w from public.ak_wallets where uid=u for update;
 if p_level is null or p_level not between 1 and least(500,w.level) then raise exception 'Level locked' using errcode='22023';end if;
 if exists(select 1 from public.ak_rounds where uid=u and created_at>now()-interval '2 seconds') then raise exception 'Wait before starting again';end if;
 gained:=floor(extract(epoch from(now()-w.life_at))/1500)::int;
 if w.lives<5 and gained>0 then w.lives:=least(5,w.lives+gained);w.life_at:=w.life_at+make_interval(secs=>gained*1500);end if;
 if w.lives<=0 then raise exception 'No lives';end if;
 if w.lives=5 then w.life_at:=now();end if;
 update public.ak_wallets set lives=w.lives-1,life_at=w.life_at where uid=u;
 insert into public.ak_rounds(uid,level,seed) values(u,p_level,floor(random()*2147483647)::bigint) returning * into r;
 return jsonb_build_object('id',r.id,'uid',u,'level',p_level,'seed',r.seed,'inventory',(select jsonb_build_object('hammer',hammer,'arrow',arrow,'cannon',cannon,'shuffle',shuffle) from public.ak_inventory where uid=u));
end $$;
create function public.ak_verify_round_data(p_id uuid,p_uid uuid) returns jsonb language sql security definer set search_path='' as $$ select to_jsonb(r) from public.ak_rounds r where r.id=p_id and r.uid=p_uid $$;
-- Only the edge verifier can call this settlement RPC. Client-provided stars are never used.
create function public.ak_settle_round(p_id uuid,p_uid uuid,p_won boolean,p_stars int,p_moves int,p_tools jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.ak_rounds%rowtype;previous int;points int:=0;month text:=to_char(now() at time zone 'UTC','YYYY-MM');clan uuid;answer jsonb;h int;a int;c int;s int;new_level boolean:=false;
begin
 perform 1 from public.ak_wallets where uid=p_uid for update;
 select * into r from public.ak_rounds where id=p_id and uid=p_uid for update;
 if not found then raise exception 'Round not found';end if;
 if r.settled then return r.result||'{"duplicate":true}';end if;
 if r.created_at<now()-interval '24 hours' then raise exception 'Round expired';end if;
 if p_won is null or p_stars is null or p_stars not between 0 and 3 or (p_won and p_stars=0) or (not p_won and p_stars<>0) or p_moves is null or p_moves not between 0 and 100 then raise exception 'Invalid result';end if;
 h:=coalesce((p_tools->>'hammer')::int,0);a:=coalesce((p_tools->>'arrow')::int,0);c:=coalesce((p_tools->>'cannon')::int,0);s:=coalesce((p_tools->>'shuffle')::int,0);
 if least(h,a,c,s)<0 or greatest(h,a,c,s)>100 then raise exception 'Invalid tools';end if;
 update public.ak_inventory set hammer=hammer-h,arrow=arrow-a,cannon=cannon-c,shuffle=shuffle-s where uid=p_uid and hammer>=h and arrow>=a and cannon>=c and shuffle>=s;
 if not found then raise exception 'Insufficient tools';end if;
 if p_won then
 select stars into previous from public.ak_level_results where uid=p_uid and level=r.level;
 new_level:=previous is null;
 insert into public.ak_level_results values(p_uid,r.level,p_stars) on conflict(uid,level) do update set stars=greatest(public.ak_level_results.stars,excluded.stars);
 update public.ak_wallets set coins=coins+case when new_level then 50+p_moves*5 else 0 end,stars=stars+greatest(0,p_stars-coalesce(previous,0)),level=greatest(level,least(500,r.level+1)) where uid=p_uid;
 insert into public.ak_collection_state(uid) values(p_uid) on conflict do nothing;
 update public.ak_collection_state set season=month,points=0,tiers='{}' where uid=p_uid and season<>month;
 insert into public.ak_season_levels values(p_uid,month,r.level) on conflict do nothing;
 if found then points:=20+p_stars*10;update public.ak_collection_state set points=least(5000,public.ak_collection_state.points+points) where uid=p_uid;end if;
 select clan_id into clan from public.ak_members where uid=p_uid;
 if clan is not null and points>0 then insert into public.ak_event_scores values(p_uid,clan,month,points) on conflict(uid,clan_id,season) do update set points=public.ak_event_scores.points+excluded.points;end if;
 end if;
 answer:=jsonb_build_object('uid',p_uid,'sessionId',r.id,'won',p_won,'stars',p_stars,'points',points,'coins',case when p_won and new_level then 50+p_moves*5 else 0 end,'duplicate',false);
 update public.ak_rounds set settled=true,result=answer where id=r.id;return answer;
end $$;
revoke all on function public.ak_begin_round(int),public.ak_verify_round_data(uuid,uuid),public.ak_settle_round(uuid,uuid,boolean,int,int,jsonb) from public,anon,authenticated;
grant execute on function public.ak_begin_round(int) to authenticated;
grant execute on function public.ak_verify_round_data(uuid,uuid),public.ak_settle_round(uuid,uuid,boolean,int,int,jsonb) to service_role;
notify pgrst,'reload schema';
