-- Server-owned streaks and capability-gated round snapshots. Old APKs keep power 1.
alter table public.ak_wallets add column win_streak integer not null default 0 check(win_streak between 0 and 1000000),add column best_streak integer not null default 0 check(best_streak between 0 and 1000000);
alter table public.ak_rounds add column light_power integer not null default 1 check(light_power in(1,2));
alter function public.ak_player_profile() rename to ak_player_profile_before_power;
revoke all on function public.ak_player_profile_before_power() from public,anon,authenticated;
create function public.ak_player_profile() returns jsonb language sql security definer set search_path='' as $$ select public.ak_player_profile_before_power()||jsonb_build_object('winStreak',w.win_streak,'bestStreak',w.best_streak) from public.ak_wallets w where w.uid=auth.uid() $$;
revoke all on function public.ak_player_profile() from public,anon;grant execute on function public.ak_player_profile() to authenticated;
create function public.ak_begin_power_round(p_level int,p_request_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare answer jsonb;r public.ak_rounds%rowtype;
begin
 answer:=public.ak_begin_round(p_level,p_request_id);
 -- Only a newly created session is assigned power. Recovered old intents and
 -- already-started rounds retain their original capability forever.
 update public.ak_rounds set light_power=case when (select win_streak from public.ak_wallets where uid=auth.uid())>=10 then 2 else 1 end where id=(answer->>'id')::uuid and created_at=transaction_timestamp();
 select * into r from public.ak_rounds where id=(answer->>'id')::uuid and uid=auth.uid();
 return answer||jsonb_build_object('lightPower',r.light_power);
end $$;
revoke all on function public.ak_begin_power_round(int,uuid) from public,anon;grant execute on function public.ak_begin_power_round(int,uuid) to authenticated;
alter function public.ak_settle_round(uuid,uuid,boolean,int,int,jsonb) rename to ak_settle_round_before_power;
revoke all on function public.ak_settle_round_before_power(uuid,uuid,boolean,int,int,jsonb) from public,anon,authenticated,service_role;
create function public.ak_settle_round(p_id uuid,p_uid uuid,p_won boolean,p_stars int,p_moves int,p_tools jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare answer jsonb;w public.ak_wallets%rowtype;
begin
 answer:=public.ak_settle_round_before_power(p_id,p_uid,p_won,p_stars,p_moves,p_tools);
 if coalesce((answer->>'duplicate')::boolean,false) then return answer;end if;
 update public.ak_wallets set win_streak=case when p_won then least(1000000,win_streak+1) else 0 end,best_streak=greatest(best_streak,case when p_won then least(1000000,win_streak+1) else 0 end) where uid=p_uid returning * into w;
 answer:=answer||jsonb_build_object('winStreak',w.win_streak,'bestStreak',w.best_streak);
 update public.ak_rounds set result=answer where id=p_id and uid=p_uid;return answer;
end $$;
revoke all on function public.ak_settle_round(uuid,uuid,boolean,int,int,jsonb) from public,anon,authenticated;grant execute on function public.ak_settle_round(uuid,uuid,boolean,int,int,jsonb) to service_role;
notify pgrst,'reload schema';
