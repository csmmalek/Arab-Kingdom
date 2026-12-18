create or replace function public.ak_settle_round(p_id uuid,p_uid uuid,p_won boolean,p_stars int,p_moves int,p_tools jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.ak_rounds%rowtype;previous int;earned_points int:=0;month text:=to_char(now() at time zone 'UTC','YYYY-MM');clan uuid;answer jsonb;h int;a int;c int;s int;new_level boolean:=false;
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
 if found then earned_points:=20+p_stars*10;update public.ak_collection_state set points=least(5000,public.ak_collection_state.points+earned_points) where uid=p_uid;end if;
 select clan_id into clan from public.ak_members where uid=p_uid;
 if clan is not null and earned_points>0 then insert into public.ak_event_scores values(p_uid,clan,month,earned_points) on conflict(uid,clan_id,season) do update set points=public.ak_event_scores.points+excluded.points;end if;
 end if;
 answer:=jsonb_build_object('uid',p_uid,'sessionId',r.id,'won',p_won,'stars',p_stars,'points',earned_points,'coins',case when p_won and new_level then 50+p_moves*5 else 0 end,'duplicate',false);
 update public.ak_rounds set settled=true,result=answer where id=r.id;return answer;
end $$;
do $$ declare definition text;begin select pg_get_functiondef('public.ak_community(text,jsonb)'::regprocedure) into definition;execute replace(definition,'jsonb_agg(tier)','jsonb_agg(ak_event_claims.tier)');end $$;
notify pgrst,'reload schema';
