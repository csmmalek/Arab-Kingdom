-- Additive staff capabilities. Existing ak_admins remain owners; never demoted here.
create table public.ak_staff_roles(uid uuid primary key references public.ak_profiles(uid) on delete cascade,role text not null check(role in('support','moderator','economy','auditor')),granted_by uuid not null references public.ak_profiles(uid),updated_at timestamptz not null default now());
alter table public.ak_staff_roles enable row level security;
revoke all on public.ak_staff_roles from public,anon,authenticated;
create function public.ak_admin_console(p_op text,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();staff_role text;owner_ok boolean;target_id uuid;request_id uuid;reason text;delta int;before_lives int;after_lives int;result jsonb;receipt public.ak_admin_audit%rowtype;
begin
 perform public.ak_require_active();
 select exists(select 1 from public.ak_admins where uid=u) into owner_ok;
 if owner_ok then staff_role:='owner';else select role into staff_role from public.ak_staff_roles where uid=u;end if;
 if staff_role is null then raise exception 'Admin required' using errcode='42501';end if;
 if p_op='capabilities' then return jsonb_build_object('role',staff_role,'owner',owner_ok,'players',staff_role in('owner','support','moderator','economy'),'lives',staff_role in('owner','economy'),'roles',owner_ok,'logs',staff_role in('owner','auditor'),'health',true);end if;
 if p_op='health' then return jsonb_build_object('database','reachable','serverTime',now(),'walletRealtime',exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='ak_wallets'),'socialRealtime',exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='ak_social_signals'));end if;
 if p_op='players' then
  if staff_role not in('owner','support','moderator','economy') then raise exception 'Capability required' using errcode='42501';end if;
  select coalesce(jsonb_agg(x),'[]') into result from(select p.uid,p.name,p.player_id as "playerId",p.banned,w.lives,w.level,w.stars from public.ak_profiles p join public.ak_wallets w using(uid) where coalesce(p_data->>'search','')='' or p.player_id::text=p_data->>'search' or p.name ilike '%'||left(p_data->>'search',24)||'%' order by p.created_at desc limit 50)x;return result;
 elsif p_op='logs' then
  if staff_role not in('owner','auditor') then raise exception 'Capability required' using errcode='42501';end if;
  select coalesce(jsonb_agg(x),'[]') into result from(select * from public.ak_admin_audit order by created_at desc limit 100)x;return result;
 elsif p_op='roles' then
  if not owner_ok then raise exception 'Owner required' using errcode='42501';end if;
  select coalesce(jsonb_agg(x),'[]') into result from(select p.uid,p.name,p.player_id as "playerId",s.role,s.updated_at from public.ak_staff_roles s join public.ak_profiles p using(uid) order by s.updated_at desc limit 100)x;return result;
 elsif p_op not in('adjustLives','setRole') then raise exception 'Invalid operation' using errcode='22023';end if;
 if p_op='adjustLives' and staff_role not in('owner','economy') then raise exception 'Capability required' using errcode='42501';end if;
 if p_op='setRole' and not owner_ok then raise exception 'Owner required' using errcode='42501';end if;
 target_id:=nullif(p_data->>'targetUid','')::uuid;request_id:=nullif(p_data->>'id','')::uuid;reason:=trim(p_data->>'reason');
 if target_id is null or request_id is null or reason is null or char_length(reason) not between 3 and 160 then raise exception 'Invalid request' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(request_id::text,22));
 select * into receipt from public.ak_admin_audit where id=request_id;
 if found then
  if receipt.actor<>u or receipt.target<>target_id or receipt.operation<>'console:'||p_op or receipt.data is distinct from p_data then raise exception 'Request conflict' using errcode='22023';end if;
  return jsonb_build_object('id',request_id,'duplicate',true);
 end if;
 if not exists(select 1 from public.ak_profiles where uid=target_id) then raise exception 'Player not found';end if;
 if p_op='adjustLives' then
  delta:=(p_data->>'delta')::int;if delta is null or delta=0 or delta not between -5 and 5 then raise exception 'Invalid hearts change' using errcode='22023';end if;
  select lives into before_lives from public.ak_wallets where uid=target_id for update;if not found then raise exception 'Player not found';end if;
  after_lives:=before_lives+delta;if after_lives not between 0 and 5 then raise exception 'Hearts out of range' using errcode='22023';end if;
  update public.ak_wallets set lives=after_lives,life_at=case when before_lives=5 or after_lives=5 then now() else life_at end,updated_at=now() where uid=target_id;
 else
  if p_data->>'role' is null or p_data->>'role' not in('none','support','moderator','economy','auditor') then raise exception 'Invalid role' using errcode='22023';end if;
  -- Never alter legacy owner membership, even on a replayed/delayed GUI action.
  perform 1 from public.ak_profiles where uid=target_id for update;
  if exists(select 1 from public.ak_admins where uid=target_id) then raise exception 'Owner account is protected';end if;
  if p_data->>'role'='none' then delete from public.ak_staff_roles where uid=target_id;
  else insert into public.ak_staff_roles(uid,role,granted_by) values(target_id,p_data->>'role',u) on conflict(uid) do update set role=excluded.role,granted_by=u,updated_at=now();end if;
 end if;
 insert into public.ak_admin_audit(id,actor,target,operation,data,created_at) values(request_id,u,target_id,'console:'||p_op,p_data,now());
 return jsonb_build_object('id',request_id,'duplicate',false);
end $$;
revoke all on function public.ak_admin_console(text,jsonb) from public,anon;
grant execute on function public.ak_admin_console(text,jsonb) to authenticated;
notify pgrst,'reload schema';
