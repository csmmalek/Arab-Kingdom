-- Never change the board rules of an in-flight/old-APK round.
alter table public.ak_rounds add column ruleset integer not null default 1 check(ruleset in(1,2));
create function public.ak_begin_royal_round(p_level int,p_request_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare answer jsonb;already_started boolean;revision int;
begin
 perform public.ak_require_active();
 perform 1 from public.ak_wallets where uid=auth.uid() for update;
 select exists(select 1 from public.ak_rounds where uid=auth.uid() and request_id=p_request_id) into already_started;
 answer:=public.ak_begin_power_round(p_level,p_request_id);
 if not already_started then update public.ak_rounds set ruleset=2 where id=(answer->>'id')::uuid and uid=auth.uid();end if;
 select ruleset into revision from public.ak_rounds where id=(answer->>'id')::uuid and uid=auth.uid();
 return answer||jsonb_build_object('ruleset',revision);
end $$;
revoke all on function public.ak_begin_royal_round(int,uuid) from public,anon;
grant execute on function public.ak_begin_royal_round(int,uuid) to authenticated;
notify pgrst,'reload schema';
