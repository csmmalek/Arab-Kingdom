create table public.ak_daily_claims(uid uuid not null references public.ak_profiles(uid) on delete cascade,day date not null default (now() at time zone 'UTC')::date,primary key(uid,day));
create table public.ak_admin_requests(uid uuid primary key references public.ak_profiles(uid) on delete cascade,created_at timestamptz not null default now());
alter table public.ak_daily_claims enable row level security;
alter table public.ak_admin_requests enable row level security;
revoke all on public.ak_daily_claims,public.ak_admin_requests from anon,authenticated;
create function public.ak_require_active() returns void language plpgsql security definer set search_path='' as $$ begin if auth.uid() is null or exists(select 1 from public.ak_profiles where uid=auth.uid() and banned) then raise exception 'Account unavailable' using errcode='42501';end if;end $$;
revoke all on function public.ak_require_active() from public,anon,authenticated;
-- Add active-account checks without changing the proven economy algorithms/signatures.
do $$ declare f record;definition text;begin
 for f in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('ak_purchase','ak_spin_wheel','ak_identity_action','ak_shop_state','ak_wheel_status','ak_update_cosmetics','ak_init_player') loop
 definition:=pg_get_functiondef(f.oid);definition:=regexp_replace(definition,E'(\nbegin\n)',E'\\1 perform public.ak_require_active();\n');execute definition;
 end loop;
end $$;
alter function public.ak_community(text,jsonb) rename to ak_community_v3;
revoke all on function public.ak_community_v3(text,jsonb) from public,anon,authenticated;
create function public.ak_community(p_op text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();result jsonb;duplicate boolean;
begin
 perform public.ak_require_active();
 if p_op='daily' then
 perform 1 from public.ak_wallets where uid=u for update;
 insert into public.ak_daily_claims(uid) values(u) on conflict do nothing;duplicate:=not found;
 if not duplicate then update public.ak_wallets set coins=coins+100 where uid=u;end if;
 return jsonb_build_object('uid',u,'coins',100,'duplicate',duplicate,'day',(now() at time zone 'UTC')::date);
 elsif p_op='requestAdmin' then
 insert into public.ak_admin_requests(uid) values(u) on conflict do nothing;return '{"status":"pending"}';
 end if;
 result:=public.ak_community_v3(p_op,p_data);
 if p_op in ('adminConfig','adminBan','adminReport') then insert into public.ak_admin_audit values(gen_random_uuid(),u,null,p_op,p_data,now());end if;
 return result;
end $$;
revoke all on function public.ak_community(text,jsonb) from public,anon;
grant execute on function public.ak_community(text,jsonb) to authenticated;
notify pgrst,'reload schema';
