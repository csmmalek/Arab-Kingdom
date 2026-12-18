-- Future-only alliance event configuration. Never changes an active period's rules.
create table public.ak_event_rules(period text primary key,kind text not null check(kind in('weekly','monthly')),starts_at timestamptz not null,ends_at timestamptz not null,thresholds int[] not null,coins int[] not null,gems int[] not null,revision int not null default 1,updated_by uuid not null references public.ak_profiles(uid),updated_at timestamptz not null default now(),check(starts_at<ends_at));
alter table public.ak_event_rules enable row level security;
revoke all on public.ak_event_rules from public,anon,authenticated;
create function public.ak_event_period(p_kind text,p_next boolean default false) returns jsonb language plpgsql stable set search_path='' as $$
declare start_local timestamp;end_local timestamp;period_key text;
begin
 if p_kind='weekly' then start_local:=date_trunc('week',now() at time zone 'UTC')+case when p_next then interval '7 days' else interval '0 days' end;end_local:=start_local+interval '7 days';period_key:='W'||to_char(start_local,'IYYY-IW');
 elsif p_kind='monthly' then start_local:=date_trunc('month',now() at time zone 'UTC')+case when p_next then interval '1 month' else interval '0 days' end;end_local:=start_local+interval '1 month';period_key:=to_char(start_local,'YYYY-MM');
 else raise exception 'Invalid period' using errcode='22023';end if;
 return jsonb_build_object('period',period_key,'kind',p_kind,'startsAt',start_local at time zone 'UTC','endsAt',end_local at time zone 'UTC');
end $$;
revoke all on function public.ak_event_period(text,boolean) from public,anon,authenticated;
create function public.ak_event_admin(p_op text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();calendar jsonb;kind text;request_id uuid;receipt public.ak_admin_audit%rowtype;r public.ak_event_rules%rowtype;v_thresholds int[];v_coins int[];v_gems int[];i int;reason text;
begin
 perform public.ak_require_active();if not exists(select 1 from public.ak_admins where uid=u) then raise exception 'Owner required' using errcode='42501';end if;
 kind:=p_data->>'kind';calendar:=public.ak_event_period(kind,true);
 if p_op='state' then select * into r from public.ak_event_rules where period=calendar->>'period';return calendar||jsonb_build_object('revision',coalesce(r.revision,0),'thresholds',coalesce(r.thresholds,case when kind='weekly' then array[200,600,1200,2400,4000]else array[500,1500,3000,6000,10000]end),'coins',coalesce(r.coins,array[100,200,300,400,500]),'gems',coalesce(r.gems,array[2,4,6,8,10]));end if;
 if p_op<>'save' then raise exception 'Invalid operation' using errcode='22023';end if;
 request_id:=nullif(p_data->>'id','')::uuid;reason:=trim(p_data->>'reason');
 if request_id is null or reason is null or char_length(reason) not between 3 and 160 or jsonb_typeof(p_data->'thresholds') is distinct from 'array' or jsonb_typeof(p_data->'coins') is distinct from 'array' or jsonb_typeof(p_data->'gems') is distinct from 'array' then raise exception 'Invalid rules' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(request_id::text,24));
 select * into receipt from public.ak_admin_audit where id=request_id;
 if found then if receipt.actor is distinct from u or receipt.operation is distinct from 'events:save' or receipt.data is distinct from p_data then raise exception 'Request conflict' using errcode='22023';end if;return jsonb_build_object('duplicate',true,'id',request_id);end if;
 if p_data->>'period' is distinct from calendar->>'period' then raise exception 'Period is not editable' using errcode='22023';end if;
 select array_agg(value::int order by ord) into v_thresholds from jsonb_array_elements_text(p_data->'thresholds')with ordinality as x(value,ord);
 select array_agg(value::int order by ord) into v_coins from jsonb_array_elements_text(p_data->'coins')with ordinality as x(value,ord);
 select array_agg(value::int order by ord) into v_gems from jsonb_array_elements_text(p_data->'gems')with ordinality as x(value,ord);
 if cardinality(v_thresholds) is distinct from 5 or cardinality(v_coins) is distinct from 5 or cardinality(v_gems) is distinct from 5 then raise exception 'Five tiers required' using errcode='22023';end if;
 for i in 1..5 loop if v_thresholds[i] is null or v_coins[i] is null or v_gems[i] is null or v_thresholds[i] not between 1 and 1000000 or v_coins[i] not between 0 and 10000 or v_gems[i] not between 0 and 100 or(i>1 and v_thresholds[i]<=v_thresholds[i-1]) then raise exception 'Invalid tier values' using errcode='22023';end if;end loop;
 perform pg_advisory_xact_lock(hashtextextended(calendar->>'period',25));
 select * into r from public.ak_event_rules where period=calendar->>'period' for update;
 if coalesce(r.revision,0) is distinct from (p_data->>'revision')::int then raise exception 'Rules changed' using errcode='40001';end if;
 insert into public.ak_event_rules(period,kind,starts_at,ends_at,thresholds,coins,gems,revision,updated_by) values(calendar->>'period',kind,(calendar->>'startsAt')::timestamptz,(calendar->>'endsAt')::timestamptz,v_thresholds,v_coins,v_gems,coalesce(r.revision,0)+1,u) on conflict(period) do update set thresholds=excluded.thresholds,coins=excluded.coins,gems=excluded.gems,revision=excluded.revision,updated_by=u,updated_at=now();
 insert into public.ak_admin_audit(id,actor,target,operation,data,created_at) values(request_id,u,null,'events:save',p_data,now());
 return jsonb_build_object('id',request_id,'duplicate',false,'period',calendar->>'period','revision',coalesce(r.revision,0)+1);
end $$;
revoke all on function public.ak_event_admin(text,jsonb) from public,anon;
grant execute on function public.ak_event_admin(text,jsonb) to authenticated;
alter function public.ak_community(text,jsonb) rename to ak_community_before_event_rules;
revoke all on function public.ak_community_before_event_rules(text,jsonb) from public,anon,authenticated;
create function public.ak_community(p_op text,p_data jsonb default '{}')returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;r public.ak_event_rules%rowtype;u uuid:=auth.uid();kind text;calendar jsonb;tier_num int;mine uuid;own_points bigint;total_points bigint;
begin
 if p_op not in('events','eventClaim') then return public.ak_community_before_event_rules(p_op,p_data);end if;
 perform public.ak_require_active();kind:=case when p_data->>'period'='weekly' then 'weekly' else 'monthly' end;calendar:=public.ak_event_period(kind,false);
 select * into r from public.ak_event_rules where period=calendar->>'period';
 if not found then
  result:=public.ak_community_before_event_rules(p_op,p_data);
  return result||jsonb_build_object('rules',jsonb_build_object('thresholds',case when kind='weekly' then array[200,600,1200,2400,4000]else array[500,1500,3000,6000,10000]end,'coins',array[100,200,300,400,500],'gems',array[2,4,6,8,10]),'endsAt',calendar->'endsAt');
 end if;
 if p_op='eventClaim' then
  perform 1 from public.ak_wallets where uid=u for update;
  select clan_id into mine from public.ak_members where uid=u;
  if mine is null then raise exception 'Membership required' using errcode='42501';end if;
  tier_num:=(p_data->>'tier')::int;if tier_num is null or tier_num not between 1 and 5 then raise exception 'Invalid tier' using errcode='22023';end if;
  if not exists(select 1 from public.ak_event_claims where uid=u and season=r.period and tier=tier_num) then
   select coalesce(sum(points),0),coalesce(sum(points)filter(where uid=u),0) into total_points,own_points from public.ak_event_scores where clan_id=mine and season=r.period;
   if own_points<=0 or total_points<r.thresholds[tier_num] then raise exception 'Tier not available';end if;
   insert into public.ak_event_claims(uid,season,tier) values(u,r.period,tier_num) on conflict do nothing;
   if found then update public.ak_wallets set coins=coins+r.coins[tier_num],gems=gems+r.gems[tier_num],updated_at=now() where uid=u;end if;
  end if;
 end if;
 result:=public.ak_community_before_event_rules('events',p_data);
 return result||jsonb_build_object('rules',jsonb_build_object('thresholds',r.thresholds,'coins',r.coins,'gems',r.gems),'endsAt',r.ends_at,'rulesRevision',r.revision);
end $$;
revoke all on function public.ak_community(text,jsonb) from public,anon;
grant execute on function public.ak_community(text,jsonb) to authenticated;
notify pgrst,'reload schema';
