-- Snapshot exactly once, including retries in the same transaction and
-- concurrent tabs. The wallet lock is shared with round creation/settlement.
create or replace function public.ak_begin_power_round(p_level int,p_request_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare answer jsonb;r public.ak_rounds%rowtype;already_started boolean;
begin
 perform public.ak_require_active();
 perform 1 from public.ak_wallets where uid=auth.uid() for update;
 select exists(select 1 from public.ak_rounds where uid=auth.uid() and request_id=p_request_id) into already_started;
 answer:=public.ak_begin_round(p_level,p_request_id);
 if not already_started then
 update public.ak_rounds set light_power=case when (select win_streak from public.ak_wallets where uid=auth.uid())>=10 then 2 else 1 end where id=(answer->>'id')::uuid;
 end if;
 select * into r from public.ak_rounds where id=(answer->>'id')::uuid and uid=auth.uid();
 return answer||jsonb_build_object('lightPower',r.light_power);
end $$;
notify pgrst,'reload schema';
