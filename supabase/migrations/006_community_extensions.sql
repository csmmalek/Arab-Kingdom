create table public.ak_join_requests(clan_id uuid not null references public.ak_clans(id) on delete cascade,uid uuid not null references public.ak_profiles(uid) on delete cascade,created_at timestamptz not null default now(),primary key(clan_id,uid));
create table public.ak_help_requests(id uuid primary key default gen_random_uuid(),clan_id uuid not null references public.ak_clans(id) on delete cascade,uid uuid not null references public.ak_profiles(uid) on delete cascade,created_at timestamptz not null default now(),helpers uuid[] not null default '{}');
alter table public.ak_join_requests enable row level security;
alter table public.ak_help_requests enable row level security;
revoke all on public.ak_join_requests,public.ak_help_requests from anon,authenticated;
alter function public.ak_community(text,jsonb) rename to ak_community_base;
revoke all on function public.ak_community_base(text,jsonb) from public,anon,authenticated;
create function public.ak_community(p_op text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();mine uuid;clan uuid;target_id uuid;result jsonb;req public.ak_help_requests%rowtype;
begin
 if u is null or not exists(select 1 from public.ak_profiles where uid=u and not banned) then raise exception 'Authentication required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 select clan_id into mine from public.ak_members where uid=u;
 if p_op in ('requestJoin','reviewJoin','joinRequests') then
 clan:=(p_data->>'clanId')::uuid;perform 1 from public.ak_clans where id=clan for update;if not found then raise exception 'Alliance not found';end if;
 if p_op='requestJoin' then
 if mine is not null then raise exception 'Leave current alliance first';end if;
 if (select count(*) from public.ak_join_requests where uid=u)>=5 then raise exception 'Request limit';end if;
 insert into public.ak_join_requests values(clan,u,now()) on conflict do nothing;return '{}';
 end if;
 if not exists(select 1 from public.ak_clans where id=clan and leader=u) then return '[]';end if;
 if p_op='joinRequests' then select coalesce(jsonb_agg(x),'[]') into result from (select p.uid,p.name,p.avatar from public.ak_join_requests j join public.ak_profiles p using(uid) where j.clan_id=clan order by j.created_at limit 50)x;return result;end if;
 target_id:=(p_data->>'targetUid')::uuid;
 if p_data->>'decision'='accepted' then
 if (select count(*) from public.ak_members where clan_id=clan)>=50 then raise exception 'Alliance full';end if;
 if not exists(select 1 from public.ak_join_requests where clan_id=clan and uid=target_id) then raise exception 'Request not found';end if;
 insert into public.ak_members values(target_id,clan,'member');delete from public.ak_join_requests where uid=target_id;
 else delete from public.ak_join_requests where uid=target_id and clan_id=clan;end if;return '{}';
 elsif p_op in ('helpRequests','requestHelp','sendHelp','setRole') then
 if mine is null then raise exception 'Membership required' using errcode='42501';end if;
 perform 1 from public.ak_clans where id=mine for update;
 if p_op='requestHelp' then
 if exists(select 1 from public.ak_help_requests where uid=u and created_at>now()-interval '4 hours') then raise exception 'Help available every four hours';end if;
 insert into public.ak_help_requests(clan_id,uid) values(mine,u);return '{}';
 elsif p_op='helpRequests' then
 if mine is distinct from (p_data->>'clanId')::uuid then raise exception 'Membership required' using errcode='42501';end if;
 select coalesce(jsonb_agg(x),'[]') into result from (select h.id,h.uid,p.name,h.helpers,h.created_at as "createdAt" from public.ak_help_requests h join public.ak_profiles p using(uid) where h.clan_id=mine and h.created_at>now()-interval '4 hours' order by h.created_at desc limit 50)x;return result;
 elsif p_op='sendHelp' then
 select * into req from public.ak_help_requests where id=(p_data->>'helpId')::uuid and clan_id=mine and created_at>now()-interval '4 hours' for update;
 if not found or req.uid=u or u=any(req.helpers) or cardinality(req.helpers)>=5 then raise exception 'Help unavailable';end if;
 update public.ak_help_requests set helpers=array_append(helpers,u) where id=req.id;
 update public.ak_wallets set lives=least(5,lives+1) where uid=req.uid;return '{}';
 else
 if not exists(select 1 from public.ak_clans where id=mine and leader=u) then raise exception 'Leader required' using errcode='42501';end if;
 if p_data->>'role' not in ('elder','member') then raise exception 'Invalid role';end if;
 update public.ak_members set role=p_data->>'role' where clan_id=mine and uid=(p_data->>'targetUid')::uuid and uid<>u;return '{}';end if;
 elsif p_op='myReports' then
 select coalesce(jsonb_agg(x),'[]') into result from (select id,reason,status,created_at from public.ak_reports where uid=u order by created_at desc limit 30)x;return result;
 end if;
 return public.ak_community_base(p_op,p_data);
end $$;
revoke all on function public.ak_community(text,jsonb) from public,anon;
grant execute on function public.ak_community(text,jsonb) to authenticated;
-- Extend the profile without exposing private fields in leaderboard responses.
alter function public.ak_player_profile() rename to ak_player_profile_base;
revoke all on function public.ak_player_profile_base() from public,anon,authenticated;
create function public.ak_player_profile() returns jsonb language sql security definer set search_path='' as $$ select public.ak_player_profile_base()||jsonb_build_object('bio',p.bio,'banned',p.banned) from public.ak_profiles p where p.uid=auth.uid() $$;
revoke all on function public.ak_player_profile() from public,anon;
grant execute on function public.ak_player_profile() to authenticated;
notify pgrst,'reload schema';
