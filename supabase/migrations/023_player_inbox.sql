-- Plain-text in-game inbox, not a push provider or an automatic reward claim.
create table public.ak_notifications(id uuid primary key,uid uuid not null references public.ak_profiles(uid) on delete cascade,title text not null check(char_length(title) between 1 and 80),body text not null check(char_length(body) between 1 and 500),created_by uuid not null references public.ak_profiles(uid),created_at timestamptz not null default now(),read_at timestamptz);
create index ak_notifications_owner_time on public.ak_notifications(uid,created_at desc);
alter table public.ak_notifications enable row level security;
revoke all on public.ak_notifications from public,anon,authenticated;
grant select on public.ak_notifications to authenticated;
create policy ak_notification_owner_read on public.ak_notifications for select to authenticated using(uid=auth.uid() and exists(select 1 from public.ak_profiles where uid=auth.uid() and not banned));
create function public.ak_inbox(p_op text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();target_id uuid;request_id uuid;result jsonb;v_title text;v_body text;reason text;receipt public.ak_admin_audit%rowtype;
begin
 perform public.ak_require_active();
 if p_op='state' then
  select jsonb_build_object('unread',(select count(*) from public.ak_notifications where uid=u and read_at is null),'items',coalesce((select jsonb_agg(x) from(select id,title,body,created_at as "createdAt",read_at as "readAt" from public.ak_notifications where uid=u order by created_at desc,id desc limit 50)x),'[]'::jsonb)) into result;return result;
 elsif p_op='read' then
  request_id:=nullif(p_data->>'id','')::uuid;if request_id is null then raise exception 'Invalid request' using errcode='22023';end if;
  update public.ak_notifications set read_at=coalesce(read_at,now()) where id=request_id and uid=u;
  if not found then raise exception 'Notification unavailable' using errcode='42501';end if;
  return jsonb_build_object('id',request_id,'read',true);
 elsif p_op<>'send' then raise exception 'Invalid operation' using errcode='22023';end if;
 if not exists(select 1 from public.ak_admins where uid=u) and not exists(select 1 from public.ak_staff_roles where uid=u and role='moderator') then raise exception 'Capability required' using errcode='42501';end if;
 request_id:=nullif(p_data->>'id','')::uuid;target_id:=nullif(p_data->>'targetUid','')::uuid;v_title:=trim(p_data->>'title');v_body:=trim(p_data->>'body');reason:=trim(p_data->>'reason');
 if request_id is null or target_id is null or v_title is null or v_body is null or reason is null or char_length(v_title) not between 1 and 80 or char_length(v_body) not between 1 and 500 or char_length(reason) not between 3 and 160 or v_title~'[[:cntrl:]]' then raise exception 'Invalid notification' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(request_id::text,23));
 perform pg_advisory_xact_lock(hashtextextended(u::text||':'||target_id::text,24));
 select * into receipt from public.ak_admin_audit where id=request_id;
 if found then
  if receipt.actor is distinct from u or receipt.target is distinct from target_id or receipt.operation is distinct from 'console:sendNotification' or receipt.data is distinct from p_data then raise exception 'Request conflict' using errcode='22023';end if;
  return jsonb_build_object('id',request_id,'duplicate',true);
 end if;
 if not exists(select 1 from public.ak_profiles where uid=target_id and not banned) then raise exception 'Player not found';end if;
 -- Prevent accidental bursts to the same recipient. Duplicate retries above bypass this.
 if exists(select 1 from public.ak_notifications where created_by=u and uid=target_id and created_at>now()-interval '10 seconds') then raise exception 'Wait before sending again';end if;
 insert into public.ak_notifications(id,uid,title,body,created_by) values(request_id,target_id,v_title,v_body,u);
 insert into public.ak_admin_audit(id,actor,target,operation,data,created_at) values(request_id,u,target_id,'console:sendNotification',p_data,now());
 return jsonb_build_object('id',request_id,'duplicate',false);
end $$;
revoke all on function public.ak_inbox(text,jsonb) from public,anon;
grant execute on function public.ak_inbox(text,jsonb) to authenticated;
alter function public.ak_admin_console(text,jsonb) rename to ak_admin_console_before_inbox;
revoke all on function public.ak_admin_console_before_inbox(text,jsonb) from public,anon,authenticated;
create function public.ak_admin_console(p_op text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_op='sendNotification' then return public.ak_inbox('send',p_data);end if;
 result:=public.ak_admin_console_before_inbox(p_op,p_data);
 if p_op='capabilities' then result:=result||jsonb_build_object('notifications',result->>'role' in('owner','moderator'));end if;
 return result;
end $$;
revoke all on function public.ak_admin_console(text,jsonb) from public,anon;
grant execute on function public.ak_admin_console(text,jsonb) to authenticated;
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='ak_notifications') then alter publication supabase_realtime add table public.ak_notifications;end if;
end $$;
notify pgrst,'reload schema';
