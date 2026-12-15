-- Legacy rounds already paid a heart at start. Never charge them a second time.
alter table public.ak_rounds add column life_debited_at_start boolean not null default true;
alter table public.ak_rounds alter column life_debited_at_start set default false;
create or replace function public.ak_begin_round(p_level int,p_request_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();w public.ak_wallets%rowtype;r public.ak_rounds%rowtype;gained int;
begin
 if u is null or not exists(select 1 from public.ak_profiles where uid=u and not banned) then raise exception 'Authentication required' using errcode='42501';end if;
 if p_request_id is null then raise exception 'Request ID required' using errcode='22023';end if;
 select * into w from public.ak_wallets where uid=u for update;
 if not found then raise exception 'Initialize account first' using errcode='22023';end if;
 select * into r from public.ak_rounds where uid=u and request_id=p_request_id;
 if found then
  if r.level is distinct from p_level or r.settled or r.created_at<now()-interval '24 hours' then raise exception 'Request conflict' using errcode='22023';end if;
 else
  if p_level is null or p_level not between 1 and least(500,w.level) then raise exception 'Level locked' using errcode='22023';end if;
  if exists(select 1 from public.ak_rounds where uid=u and created_at>now()-interval '2 seconds') then raise exception 'Wait before starting again';end if;
  gained:=greatest(0,floor(extract(epoch from(now()-w.life_at))/1500)::int);
  if w.lives<5 and gained>0 then w.lives:=least(5,w.lives+gained);w.life_at:=w.life_at+make_interval(secs=>gained*1500);end if;
  if w.lives<=0 then raise exception 'No lives';end if;
  if w.lives=5 then w.life_at:=now();end if;
  update public.ak_wallets set lives=w.lives,life_at=w.life_at where uid=u;
  insert into public.ak_rounds(uid,level,seed,request_id) values(u,p_level,floor(random()*2147483647)::bigint,p_request_id) returning * into r;
 end if;
 return jsonb_build_object('id',r.id,'uid',u,'level',p_level,'seed',r.seed,'inventory',(select jsonb_build_object('hammer',hammer,'arrow',arrow,'cannon',cannon,'shuffle',shuffle) from public.ak_inventory where uid=u));
end $$;
alter function public.ak_settle_round(uuid,uuid,boolean,int,int,jsonb) rename to ak_settle_round_before_lives;
revoke all on function public.ak_settle_round_before_lives(uuid,uuid,boolean,int,int,jsonb) from public,anon,authenticated,service_role;
create function public.ak_settle_round(p_id uuid,p_uid uuid,p_won boolean,p_stars int,p_moves int,p_tools jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare answer jsonb;w public.ak_wallets%rowtype;gained int;charged int:=0;
begin
 -- Inner settlement owns wallet/round locks and all result/tool validation.
 answer:=public.ak_settle_round_before_lives(p_id,p_uid,p_won,p_stars,p_moves,p_tools);
 if coalesce((answer->>'duplicate')::boolean,false) then return answer;end if;
 if not p_won and not (select life_debited_at_start from public.ak_rounds where id=p_id and uid=p_uid) then
  select * into w from public.ak_wallets where uid=p_uid for update;
  gained:=greatest(0,floor(extract(epoch from(now()-w.life_at))/1500)::int);
  if w.lives<5 and gained>0 then w.lives:=least(5,w.lives+gained);w.life_at:=w.life_at+make_interval(secs=>gained*1500);end if;
  if w.lives=5 then w.life_at:=now();end if;
  charged:=least(1,w.lives);
  update public.ak_wallets set lives=greatest(0,w.lives-1),life_at=w.life_at where uid=p_uid;
 end if;
 answer:=answer||jsonb_build_object('heartLost',charged);
 update public.ak_rounds set result=answer where id=p_id and uid=p_uid;return answer;
end $$;
revoke all on function public.ak_settle_round(uuid,uuid,boolean,int,int,jsonb) from public,anon,authenticated;
grant execute on function public.ak_settle_round(uuid,uuid,boolean,int,int,jsonb) to service_role;
notify pgrst,'reload schema';
