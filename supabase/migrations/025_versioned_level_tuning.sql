-- Bounded move budgets only. Immutable round snapshots, no client board/economy input.
create table public.ak_level_configs(level int primary key check(level between 1 and 500),revision int not null check(revision>0),moves int check(moves between 8 and 45),updated_by uuid not null references public.ak_profiles(uid),updated_at timestamptz not null default now());
alter table public.ak_level_configs enable row level security;
revoke all on public.ak_level_configs from public,anon,authenticated;
alter table public.ak_rounds add column config_revision int not null default 0 check(config_revision>=0),add column level_config jsonb;
create function public.ak_level_admin(p_op text,p_data jsonb default '{}')returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();n int;r public.ak_level_configs%rowtype;receipt public.ak_admin_audit%rowtype;request_id uuid;v_moves int;reason text;
begin
 perform public.ak_require_active();if not exists(select 1 from public.ak_admins where uid=u)then raise exception 'Owner required' using errcode='42501';end if;
 n:=(p_data->>'level')::int;if n is null or n not between 1 and 500 then raise exception 'Invalid level' using errcode='22023';end if;
 if p_op='state' then select * into r from public.ak_level_configs where level=n;return jsonb_build_object('level',n,'revision',coalesce(r.revision,0),'moves',r.moves);end if;
 if p_op<>'save' then raise exception 'Invalid operation' using errcode='22023';end if;
 request_id:=nullif(p_data->>'id','')::uuid;reason:=trim(p_data->>'reason');
 if request_id is null or reason is null or char_length(reason)not between 3 and 160 or not(p_data?'moves')or jsonb_typeof(p_data->'moves')not in('number','null')then raise exception 'Invalid tuning' using errcode='22023';end if;
 if jsonb_typeof(p_data->'moves')='number' and(p_data->>'moves')!~'^[0-9]+$'then raise exception 'Integer required' using errcode='22023';end if;
 v_moves:=(p_data->>'moves')::int;if v_moves is not null and v_moves not between 8 and 45 then raise exception 'Invalid move budget' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(request_id::text,26));select * into receipt from public.ak_admin_audit where id=request_id;
 if found then if receipt.actor is distinct from u or receipt.operation is distinct from 'levels:save' or receipt.data is distinct from p_data then raise exception 'Request conflict' using errcode='22023';end if;return jsonb_build_object('id',request_id,'duplicate',true);end if;
 perform pg_advisory_xact_lock(hashtextextended(n::text,27));select * into r from public.ak_level_configs where level=n for update;
 if coalesce(r.revision,0)is distinct from(p_data->>'revision')::int then raise exception 'Level changed' using errcode='40001';end if;
 insert into public.ak_level_configs(level,revision,moves,updated_by)values(n,coalesce(r.revision,0)+1,v_moves,u)on conflict(level)do update set revision=excluded.revision,moves=excluded.moves,updated_by=u,updated_at=now();
 insert into public.ak_admin_audit(id,actor,target,operation,data,created_at)values(request_id,u,null,'levels:save',p_data,now());
 return jsonb_build_object('id',request_id,'duplicate',false,'revision',coalesce(r.revision,0)+1);
end $$;
revoke all on function public.ak_level_admin(text,jsonb)from public,anon;
grant execute on function public.ak_level_admin(text,jsonb)to authenticated;
-- Old apps retain the original endpoint and original deterministic levels.
create function public.ak_begin_configured_round(p_level int,p_request_id uuid)returns jsonb language plpgsql security definer set search_path='' as $$
declare answer jsonb;already_started boolean;r public.ak_rounds%rowtype;c public.ak_level_configs%rowtype;
begin
 perform public.ak_require_active();perform 1 from public.ak_wallets where uid=auth.uid()for update;
 select exists(select 1 from public.ak_rounds where uid=auth.uid()and request_id=p_request_id)into already_started;
 answer:=public.ak_begin_royal_round(p_level,p_request_id);
 if not already_started then
  select * into c from public.ak_level_configs where level=p_level;
  update public.ak_rounds set config_revision=coalesce(c.revision,0),level_config=case when c.moves is null then null else jsonb_build_object('moves',c.moves)end where id=(answer->>'id')::uuid and uid=auth.uid();
 end if;
 select * into r from public.ak_rounds where id=(answer->>'id')::uuid and uid=auth.uid();
 return answer||jsonb_build_object('configRevision',r.config_revision,'levelConfig',r.level_config);
end $$;
revoke all on function public.ak_begin_configured_round(int,uuid)from public,anon;
grant execute on function public.ak_begin_configured_round(int,uuid)to authenticated;
notify pgrst,'reload schema';
