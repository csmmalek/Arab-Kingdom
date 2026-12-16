-- Preserve all existing friendships/requests. Pair locks prevent new reversed duplicates.
-- Existing duplicated legacy rows are normalized in reads, not blindly deleted.
alter function public.ak_community(text,jsonb) rename to ak_community_before_social;
revoke all on function public.ak_community_before_social(text,jsonb) from public,anon,authenticated;
create function public.ak_community(p_op text,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();target_id uuid;mine uuid;f public.ak_friends%rowtype;h public.ak_help_requests%rowtype;w public.ak_wallets%rowtype;result jsonb;
begin
 perform public.ak_require_active();
 if p_op in ('friends','friendRequest','friendAccept','friendRemove','block','unblock') then
  if p_op='friends' then
   select coalesce(jsonb_agg(x),'[]') into result from (
    select distinct on(p.uid) fr.sender,fr.receiver,fr.status,p.uid,p.name,p.avatar,p.player_id as "playerId"
    from public.ak_friends fr join public.ak_profiles p on p.uid=case when fr.sender=u then fr.receiver else fr.sender end
    where u in(fr.sender,fr.receiver) and not p.banned
    order by p.uid,(fr.status='accepted') desc,fr.created_at,fr.sender limit 100
   )x;return result;
  end if;
  target_id:=nullif(p_data->>'targetUid','')::uuid;
  if target_id is null or target_id=u then raise exception 'Invalid target' using errcode='22023';end if;
  -- Same lock order for both users, even for simultaneous reciprocal requests.
  perform pg_advisory_xact_lock(hashtextextended(least(u::text,target_id::text)||':'||greatest(u::text,target_id::text),21));
  if p_op in ('friendRequest','friendAccept') then
   if not exists(select 1 from public.ak_profiles where uid=target_id and not banned) or exists(select 1 from public.ak_blocks where (owner=u and target=target_id) or(owner=target_id and target=u)) then raise exception 'Player unavailable';end if;
   select * into f from public.ak_friends where (sender=u and receiver=target_id) or(sender=target_id and receiver=u) order by(status='accepted') desc,created_at,sender limit 1 for update;
   if p_op='friendRequest' then
    if found then return jsonb_build_object('status',f.status,'sender',f.sender,'receiver',f.receiver,'duplicate',true);end if;
    -- Serialize capacity checks for both participants without acquiring opposite locks.
    perform 1 from public.ak_profiles where uid in(u,target_id) order by uid for update;
    if(select count(*) from public.ak_friends where u in(sender,receiver))>=100 or(select count(*) from public.ak_friends where target_id in(sender,receiver))>=100 then raise exception 'Friend limit';end if;
    insert into public.ak_friends(sender,receiver,status) values(u,target_id,'pending');
    return jsonb_build_object('status','pending','sender',u,'receiver',target_id,'duplicate',false);
   end if;
   if f.status='accepted' then return jsonb_build_object('status','accepted','duplicate',true);end if;
   if not exists(select 1 from public.ak_friends where sender=target_id and receiver=u and status='pending') then raise exception 'Request not found';end if;
   update public.ak_friends set status='accepted' where(sender=u and receiver=target_id)or(sender=target_id and receiver=u);
   return jsonb_build_object('status','accepted','duplicate',false);
  end if;
  if p_op='unblock' then delete from public.ak_blocks where owner=u and target=target_id;
  else
   delete from public.ak_friends where(sender=u and receiver=target_id)or(sender=target_id and receiver=u);
   if p_op='block' then insert into public.ak_blocks(owner,target) values(u,target_id) on conflict do nothing;end if;
  end if;
  return jsonb_build_object('status',case when p_op='block' then 'blocked' when p_op='unblock' then 'unblocked' else 'removed' end);
 elsif p_op in ('requestHelp','helpRequests','sendHelp') then
  select clan_id into mine from public.ak_members where uid=u;
  if mine is null then raise exception 'Membership required' using errcode='42501';end if;
  -- Serializes request cooldown, helpers, membership changes and repeated taps.
  perform 1 from public.ak_clans where id=mine for update;
  if not exists(select 1 from public.ak_members where uid=u and clan_id=mine) then raise exception 'Membership required' using errcode='42501';end if;
  if p_op='requestHelp' then
   select * into h from public.ak_help_requests where uid=u and created_at>now()-interval '4 hours' order by created_at desc limit 1;
   if found then return jsonb_build_object('id',h.id,'duplicate',true);end if;
   select * into w from public.ak_wallets where uid=u for update;
   if w.lives>=5 then raise exception 'Hearts full';end if;
   insert into public.ak_help_requests(clan_id,uid) values(mine,u) returning * into h;
   return jsonb_build_object('id',h.id,'duplicate',false);
  elsif p_op='helpRequests' then
   if mine is distinct from nullif(p_data->>'clanId','')::uuid then raise exception 'Membership required' using errcode='42501';end if;
   select coalesce(jsonb_agg(x),'[]') into result from(
    select hr.id,hr.uid,p.name,p.avatar,hr.helpers,hr.created_at as "createdAt",wr.lives>=5 as "recipientFull"
    from public.ak_help_requests hr join public.ak_profiles p using(uid) join public.ak_wallets wr using(uid)
    join public.ak_members m on m.uid=hr.uid and m.clan_id=hr.clan_id
    where hr.clan_id=mine and not p.banned and hr.created_at>now()-interval '4 hours' order by hr.created_at desc limit 50
   )x;return result;
  end if;
  select * into h from public.ak_help_requests where id=(p_data->>'helpId')::uuid and clan_id=mine and created_at>now()-interval '4 hours' for update;
  if not found or h.uid=u or not exists(select 1 from public.ak_members m join public.ak_profiles p using(uid) where m.uid=h.uid and m.clan_id=mine and not p.banned) then raise exception 'Help unavailable';end if;
  if u=any(h.helpers) then return jsonb_build_object('id',h.id,'duplicate',true);end if;
  if cardinality(h.helpers)>=5 then raise exception 'Help unavailable';end if;
  select * into w from public.ak_wallets where uid=h.uid for update;
  if w.lives>=5 then raise exception 'Hearts full';end if;
  update public.ak_wallets set lives=lives+1,life_at=case when lives+1>=5 then now() else life_at end where uid=h.uid;
  update public.ak_help_requests set helpers=array_append(helpers,u) where id=h.id;
  return jsonb_build_object('id',h.id,'duplicate',false);
 end if;
 return public.ak_community_before_social(p_op,p_data);
end $$;
revoke all on function public.ak_community(text,jsonb) from public,anon;
grant execute on function public.ak_community(text,jsonb) to authenticated;
-- Realtime SELECT uses the same boundaries as RPC. No client writes are granted.
create function public.ak_social_visible(p_kind text,p_uid uuid,p_target uuid default null,p_channel text default null) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.ak_profiles where uid=auth.uid() and not banned) and
 case p_kind
 when 'help' then exists(select 1 from public.ak_members where uid=auth.uid() and clan_id=p_target)
 when 'message' then
  not exists(select 1 from public.ak_blocks where owner=auth.uid() and target=p_uid) and
  (p_channel='global' or(p_channel='clan' and exists(select 1 from public.ak_members where uid=auth.uid() and clan_id=p_target)) or
  (p_channel='dm' and auth.uid() in(p_uid,p_target) and exists(select 1 from public.ak_friends where status='accepted' and((sender=auth.uid() and receiver=case when p_uid=auth.uid() then p_target else p_uid end)or(receiver=auth.uid() and sender=case when p_uid=auth.uid() then p_target else p_uid end))) and not exists(select 1 from public.ak_blocks where(owner=p_uid and target=p_target)or(owner=p_target and target=p_uid))))
 else false end;
$$;
revoke all on function public.ak_social_visible(text,uuid,uuid,text) from public,anon;
grant execute on function public.ak_social_visible(text,uuid,uuid,text) to authenticated;
grant select on public.ak_friends,public.ak_help_requests,public.ak_messages to authenticated;
create policy ak_friends_participant_read on public.ak_friends for select to authenticated using(auth.uid() in(sender,receiver) and exists(select 1 from public.ak_profiles where uid=auth.uid() and not banned));
create policy ak_help_member_read on public.ak_help_requests for select to authenticated using(public.ak_social_visible('help',uid,clan_id));
create policy ak_messages_authorized_read on public.ak_messages for select to authenticated using(public.ak_social_visible('message',uid,target,channel));
-- Per-player signal rows notify removals without streaming deleted relationship keys.
create table public.ak_social_signals(uid uuid primary key references public.ak_profiles(uid) on delete cascade,revision bigint not null default 1);
alter table public.ak_social_signals enable row level security;
revoke all on public.ak_social_signals from public,anon,authenticated;
grant select on public.ak_social_signals to authenticated;
create policy ak_social_signal_owner_read on public.ak_social_signals for select to authenticated using(uid=auth.uid() and exists(select 1 from public.ak_profiles where uid=auth.uid() and not banned));
create function public.ak_friend_signal() returns trigger language plpgsql security definer set search_path='' as $$
declare row_uid uuid;
begin
 for row_uid in select distinct x from unnest(array[case when tg_op='DELETE' then old.sender else new.sender end,case when tg_op='DELETE' then old.receiver else new.receiver end])x loop
  insert into public.ak_social_signals(uid) select row_uid where exists(select 1 from public.ak_profiles where uid=row_uid) on conflict(uid) do update set revision=public.ak_social_signals.revision+1;
 end loop;
 return null;
end $$;
revoke all on function public.ak_friend_signal() from public,anon,authenticated;
create trigger ak_friend_signal after insert or update or delete on public.ak_friends for each row execute function public.ak_friend_signal();
-- Dedicated app publication currently contains only ak_wallets. Never stream DELETE
-- records: PostgreSQL cannot apply SELECT RLS to deleted tuples. Removals use signals.
alter publication supabase_realtime set (publish='insert, update');
do $$ declare t text;begin
 foreach t in array array['ak_friends','ak_help_requests','ak_messages','ak_social_signals'] loop
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then execute format('alter publication supabase_realtime add table public.%I',t);end if;
 end loop;
end $$;
notify pgrst,'reload schema';
