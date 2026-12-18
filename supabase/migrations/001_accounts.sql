-- Arab Kingdom: isolated new project, owner-only profile/wallet foundation.
create table public.ak_profiles (
 uid uuid primary key references auth.users(id) on delete cascade,
 name text not null default 'Player' check (char_length(name) between 1 and 24 and name !~ '[[:cntrl:]<>]'),
 avatar integer not null default 3 check (avatar between 0 and 20),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.ak_wallets (
 uid uuid primary key references public.ak_profiles(uid) on delete cascade,
 coins bigint not null default 2000 check(coins>=0),gems bigint not null default 50 check(gems>=0),
 lives integer not null default 5 check(lives between 0 and 5),level integer not null default 1 check(level between 1 and 500),
 stars bigint not null default 0 check(stars>=0),updated_at timestamptz not null default now()
);
alter table public.ak_profiles enable row level security;
alter table public.ak_wallets enable row level security;
revoke all on table public.ak_profiles,public.ak_wallets from anon,authenticated;
grant select on table public.ak_profiles,public.ak_wallets to authenticated;
create policy ak_profile_owner_read on public.ak_profiles for select to authenticated using(uid=(select auth.uid()));
create policy ak_wallet_owner_read on public.ak_wallets for select to authenticated using(uid=(select auth.uid()));
create function public.ak_init_player(p_name text default 'Player',p_avatar integer default 3)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();result jsonb;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_name is null or char_length(trim(p_name)) not between 1 and 24 or p_name ~ '[[:cntrl:]<>]' or p_avatar is null or p_avatar not between 0 and 20 then
  raise exception 'Invalid profile' using errcode='22023';
 end if;
 insert into public.ak_profiles(uid,name,avatar) values(u,trim(p_name),p_avatar) on conflict(uid) do nothing;
 insert into public.ak_wallets(uid) values(u) on conflict(uid) do nothing;
 select jsonb_build_object('uid',p.uid,'name',p.name,'avatar',p.avatar,'coins',w.coins,'gems',w.gems,'lives',w.lives,'level',w.level,'stars',w.stars)
 into result from public.ak_profiles p join public.ak_wallets w using(uid) where p.uid=u;
 return result;
end $$;
create function public.ak_update_cosmetics(p_name text,p_avatar integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_name is null or char_length(trim(p_name)) not between 1 and 24 or p_name ~ '[[:cntrl:]<>]' or p_avatar is null or p_avatar not between 0 and 20 then
  raise exception 'Invalid profile' using errcode='22023';
 end if;
 update public.ak_profiles set name=trim(p_name),avatar=p_avatar,updated_at=now() where uid=u;
 if not found then raise exception 'Initialize profile first';end if;
 return public.ak_init_player(p_name,p_avatar);
end $$;
revoke all on function public.ak_init_player(text,integer),public.ak_update_cosmetics(text,integer) from public,anon;
grant execute on function public.ak_init_player(text,integer),public.ak_update_cosmetics(text,integer) to authenticated;
