-- New Supabase-only community. No legacy account/data import.
create table public.ak_clans(id uuid primary key default gen_random_uuid(),name text not null check(char_length(name) between 2 and 24),description text not null default '' check(char_length(description)<=240),leader uuid not null references public.ak_profiles(uid),is_open boolean not null default true,badge int not null default 0 check(badge between 0 and 15),min_level int not null default 1 check(min_level between 1 and 500),created_at timestamptz not null default now());
create table public.ak_members(uid uuid primary key references public.ak_profiles(uid) on delete cascade,clan_id uuid not null references public.ak_clans(id) on delete cascade,role text not null default 'member' check(role in ('leader','elder','member')));
create table public.ak_friends(sender uuid not null references public.ak_profiles(uid) on delete cascade,receiver uuid not null references public.ak_profiles(uid) on delete cascade,status text not null default 'pending' check(status in ('pending','accepted')),created_at timestamptz not null default now(),primary key(sender,receiver),check(sender<>receiver));
create unique index ak_friend_pair on public.ak_friends(least(sender,receiver),greatest(sender,receiver));
create table public.ak_blocks(owner uuid not null references public.ak_profiles(uid) on delete cascade,target uuid not null references public.ak_profiles(uid) on delete cascade,primary key(owner,target),check(owner<>target));
create table public.ak_messages(id bigint generated always as identity primary key,uid uuid not null references public.ak_profiles(uid) on delete cascade,channel text not null check(channel in ('global','clan','dm')),target uuid,text text not null check(char_length(text) between 1 and 500),created_at timestamptz not null default now(),check(channel='global' or target is not null));
create index ak_messages_recent on public.ak_messages(channel,created_at desc);
create table public.ak_backups(uid uuid primary key references public.ak_profiles(uid) on delete cascade,revision bigint not null default 0,data jsonb not null default '{}',updated_at timestamptz not null default now(),check(octet_length(data::text)<=524288));
create table public.ak_admins(uid uuid primary key references public.ak_profiles(uid) on delete cascade);
create table public.ak_reports(id uuid primary key default gen_random_uuid(),uid uuid not null references public.ak_profiles(uid),target uuid references public.ak_profiles(uid),reason text not null check(char_length(reason) between 3 and 500),status text not null default 'pending' check(status in ('pending','resolved','dismissed')),created_at timestamptz not null default now());
create table public.ak_public_config(id boolean primary key default true check(id),settings jsonb not null default '{"whatsappPhone":"","chatEnabled":true,"clansEnabled":true}');
insert into public.ak_public_config default values;
alter table public.ak_profiles add column bio text not null default '' check(char_length(bio)<=160),add column banned boolean not null default false;
do $$ declare t text; begin foreach t in array array['ak_clans','ak_members','ak_friends','ak_blocks','ak_messages','ak_backups','ak_admins','ak_reports','ak_public_config'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);end loop;end $$;
create function public.ak_community(p_op text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); target_id uuid; clan uuid; mine uuid; r text; result jsonb; v text; admin_ok boolean; rev bigint;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501';end if;
 if not exists(select 1 from public.ak_profiles where uid=u and not banned) then raise exception 'Account unavailable' using errcode='42501';end if;
 -- Serialize mutations by owner. Cross-owner relationship uniqueness additionally enforced in SQL.
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 select exists(select 1 from public.ak_admins where uid=u) into admin_ok;
 select clan_id into mine from public.ak_members where uid=u;
 if p_op='state' then return jsonb_build_object('uid',u,'isAdmin',admin_ok,'clanId',mine,'config',(select settings from public.ak_public_config where id));
 elsif p_op='players' then
 select coalesce(jsonb_agg(x),'[]') into result from (select p.uid,p.player_id as "playerId",p.name,p.avatar,p.bio,w.stars,w.level from public.ak_profiles p join public.ak_wallets w using(uid) where not p.banned and not exists(select 1 from public.ak_blocks b where (b.owner=u and b.target=p.uid) or (b.target=u and b.owner=p.uid)) and (coalesce(p_data->>'search','')='' or p.player_id::text=p_data->>'search' or p.name ilike '%'||left(p_data->>'search',24)||'%') order by w.stars desc,p.player_id limit 50) x;return result;
 elsif p_op='profile' then
 v:=coalesce(p_data->>'bio','');if char_length(v)>160 or v ~ '[[:cntrl:]<>]' then raise exception 'Invalid bio' using errcode='22023';end if;
 if (p_data->>'avatar')::int not between 0 and 20 then raise exception 'Invalid avatar' using errcode='22023';end if;
 update public.ak_profiles set avatar=(p_data->>'avatar')::int,bio=v,updated_at=now() where uid=u;return public.ak_player_profile();
 elsif p_op='clans' then
 select coalesce(jsonb_agg(x),'[]') into result from (select c.id,c.name,c.description,c.leader,c.is_open as "isOpen",c.badge,c.min_level as "minLevel",(select count(*) from public.ak_members m where m.clan_id=c.id) as members,(select coalesce(sum(w.stars),0) from public.ak_members m join public.ak_wallets w using(uid) where m.clan_id=c.id) as score from public.ak_clans c order by c.created_at desc limit 50)x;return result;
 elsif p_op='createClan' then
 if mine is not null then raise exception 'Leave current alliance first';end if;
 if char_length(trim(p_data->>'name')) not between 2 and 24 or p_data->>'name' ~ '[[:cntrl:]<>]' then raise exception 'Invalid name' using errcode='22023';end if;
 insert into public.ak_clans(name,description,leader,is_open,badge,min_level) values(trim(p_data->>'name'),coalesce(p_data->>'description',''),u,coalesce((p_data->>'isOpen')::boolean,true),coalesce((p_data->>'badge')::int,0),coalesce((p_data->>'minLevel')::int,1)) returning id into clan;
 insert into public.ak_members values(u,clan,'leader');return jsonb_build_object('clanId',clan);
 elsif p_op='joinClan' then
 if mine is not null then raise exception 'Leave current alliance first';end if;
 clan:=(p_data->>'clanId')::uuid;perform 1 from public.ak_clans where id=clan and is_open and min_level<=(select level from public.ak_wallets where uid=u) for update;if not found then raise exception 'Alliance closed or level too low';end if;
 if (select count(*) from public.ak_members where clan_id=clan)>=50 then raise exception 'Alliance full';end if;
 insert into public.ak_members values(u,clan,'member');return jsonb_build_object('clanId',clan);
 elsif p_op='members' then
 clan:=(p_data->>'clanId')::uuid;
 select coalesce(jsonb_agg(x),'[]') into result from (select p.uid,p.name,p.avatar,m.role,w.stars,w.level from public.ak_members m join public.ak_profiles p using(uid) join public.ak_wallets w using(uid) where m.clan_id=clan order by w.stars desc limit 50)x;return result;
 elsif p_op='leaveClan' then
 perform 1 from public.ak_clans where id=mine for update;
 if exists(select 1 from public.ak_members where uid=u and role='leader') then
  if (select count(*) from public.ak_members where clan_id=mine)>1 then raise exception 'Transfer leadership first';end if;
  delete from public.ak_clans where id=mine;
 else delete from public.ak_members where uid=u;end if;return '{}';
 elsif p_op in ('updateClan','kick','transfer') then
 perform 1 from public.ak_clans where id=mine and leader=u for update;if not found then raise exception 'Leader required' using errcode='42501';end if;
 if p_op='updateClan' then
 update public.ak_clans set name=trim(p_data->>'name'),description=coalesce(p_data->>'description',''),is_open=(p_data->>'isOpen')::boolean,min_level=(p_data->>'minLevel')::int,badge=(p_data->>'badge')::int where id=mine;
 else
 target_id:=(p_data->>'targetUid')::uuid;if target_id=u or not exists(select 1 from public.ak_members where uid=target_id and clan_id=mine) then raise exception 'Invalid member';end if;
 if p_op='kick' then delete from public.ak_members where uid=target_id and clan_id=mine;
 else update public.ak_members set role=case when uid=target_id then 'leader' else 'member' end where clan_id=mine and uid in (u,target_id);update public.ak_clans set leader=target_id where id=mine;end if;
 end if;return '{}';
 elsif p_op='friends' then
 select coalesce(jsonb_agg(x),'[]') into result from (select f.sender,f.receiver,f.status,p.uid,p.name,p.avatar,p.player_id as "playerId" from public.ak_friends f join public.ak_profiles p on p.uid=case when f.sender=u then f.receiver else f.sender end where u in (f.sender,f.receiver) limit 100)x;return result;
 elsif p_op='blocks' then
 select coalesce(jsonb_agg(x),'[]') into result from (select p.uid,p.name from public.ak_blocks b join public.ak_profiles p on p.uid=b.target where b.owner=u limit 100)x;return result;
 elsif p_op in ('friendRequest','friendAccept','friendRemove','block','unblock') then
 target_id:=(p_data->>'targetUid')::uuid;if target_id=u then raise exception 'Invalid target';end if;
 if p_op='friendRequest' then
 if not exists(select 1 from public.ak_profiles where uid=target_id and not banned) or exists(select 1 from public.ak_blocks where (owner=u and target=target_id) or (owner=target_id and target=u)) then raise exception 'Player unavailable';end if;
 if (select count(*) from public.ak_friends where u in(sender,receiver))>=100 then raise exception 'Friend limit';end if;
 insert into public.ak_friends values(u,target_id,'pending',now()) on conflict do nothing;
 elsif p_op='friendAccept' then update public.ak_friends set status='accepted' where sender=target_id and receiver=u and status='pending';
 elsif p_op='unblock' then delete from public.ak_blocks where owner=u and target=target_id;
 else
 delete from public.ak_friends where (sender=u and receiver=target_id) or (receiver=u and sender=target_id);
 if p_op='block' then insert into public.ak_blocks values(u,target_id) on conflict do nothing;end if;
 end if;return '{}';
 elsif p_op in ('messages','sendMessage') then
 v:=p_data->>'channel';target_id:=nullif(p_data->>'targetId','')::uuid;
 if v not in ('global','clan','dm') or v is null then raise exception 'Invalid channel' using errcode='22023';end if;
 if v='clan' and (mine is null or target_id is distinct from mine) then raise exception 'Membership required' using errcode='42501';end if;
 if v='dm' and (target_id is null or not exists(select 1 from public.ak_friends where status='accepted' and ((sender=u and receiver=target_id) or (receiver=u and sender=target_id))) or exists(select 1 from public.ak_blocks where (owner=u and target=target_id) or (owner=target_id and target=u))) then raise exception 'Friendship required' using errcode='42501';end if;
 if p_op='sendMessage' then
 if not coalesce((select (settings->>'chatEnabled')::boolean from public.ak_public_config where id),true) then raise exception 'Chat disabled';end if;
 if exists(select 1 from public.ak_messages where uid=u and created_at>now()-interval '2 seconds') then raise exception 'Wait before sending again';end if;
 insert into public.ak_messages(uid,channel,target,text) values(u,v,case when v='global' then null else target_id end,trim(p_data->>'text'));
 return '{}';end if;
 select coalesce(jsonb_agg(x order by x."createdAt"),'[]') into result from (select m.id,m.uid,p.name,p.avatar,m.text,m.created_at as "createdAt" from public.ak_messages m join public.ak_profiles p on p.uid=m.uid where m.channel=v and not p.banned and not exists(select 1 from public.ak_blocks b where b.owner=u and b.target=m.uid) and (v='global' or (v='clan' and m.target=mine) or (v='dm' and ((m.uid=u and m.target=target_id) or (m.uid=target_id and m.target=u)))) order by m.created_at desc limit 60)x;return result;
 elsif p_op='backupGet' then
 select jsonb_build_object('revision',revision,'data',data,'updatedAt',updated_at) into result from public.ak_backups where uid=u;return coalesce(result,'{"revision":0,"data":null}');
 elsif p_op='backupPut' then
 insert into public.ak_backups(uid) values(u) on conflict do nothing;
 select revision into rev from public.ak_backups where uid=u for update;
 if rev is distinct from (p_data->>'revision')::bigint then raise exception 'Backup conflict' using errcode='40001';end if;
 update public.ak_backups set data=p_data->'data',revision=revision+1,updated_at=now() where uid=u;return jsonb_build_object('revision',rev+1);
 elsif p_op='report' then
 if exists(select 1 from public.ak_reports where uid=u and created_at>now()-interval '1 minute') then raise exception 'Wait before reporting again';end if;
 insert into public.ak_reports(uid,target,reason) values(u,nullif(p_data->>'targetUid','')::uuid,trim(p_data->>'reason'));return '{}';
 elsif p_op='adminState' then
 if not admin_ok then raise exception 'Admin required' using errcode='42501';end if;
 return jsonb_build_object('config',(select settings from public.ak_public_config where id),'reports',(select coalesce(jsonb_agg(x),'[]') from (select * from public.ak_reports order by created_at desc limit 50)x));
 elsif p_op in ('adminConfig','adminBan','adminReport') then
 if not admin_ok then raise exception 'Admin required' using errcode='42501';end if;
 if p_op='adminConfig' then
 v:=coalesce(p_data->>'whatsappPhone','');if v !~ '^[0-9]{0,18}$' then raise exception 'Invalid phone';end if;
 update public.ak_public_config set settings=jsonb_build_object('whatsappPhone',v,'chatEnabled',coalesce((p_data->>'chatEnabled')::boolean,true),'clansEnabled',coalesce((p_data->>'clansEnabled')::boolean,true)) where id;
 elsif p_op='adminBan' then target_id:=(p_data->>'targetUid')::uuid;if target_id=u then raise exception 'Cannot ban self';end if;update public.ak_profiles set banned=coalesce((p_data->>'banned')::boolean,false) where uid=target_id;
 else update public.ak_reports set status=p_data->>'status' where id=(p_data->>'id')::uuid;end if;return '{}';
 end if;
 raise exception 'Unknown operation' using errcode='22023';
end $$;
revoke all on function public.ak_community(text,jsonb) from public,anon;
grant execute on function public.ak_community(text,jsonb) to authenticated;
notify pgrst,'reload schema';
