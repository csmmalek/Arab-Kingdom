-- Seven-digit public identifier; IDs are never authentication credentials.
create sequence public.ak_player_number_seq minvalue 1000000 maxvalue 9999999 start with 1000000 no cycle;
alter table public.ak_profiles add column player_id integer not null default nextval('public.ak_player_number_seq') unique check(player_id between 1000000 and 9999999);
revoke all on sequence public.ak_player_number_seq from public,anon,authenticated;
alter table public.ak_profiles add column rename_cards integer not null default 0 check(rename_cards>=0),add column level10_card_granted boolean not null default false;
create function public.ak_level10_rename_card() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.level>=10 then
  update public.ak_profiles set rename_cards=rename_cards+1,level10_card_granted=true where uid=new.uid and not level10_card_granted;
 end if;
 return new;
end $$;
revoke all on function public.ak_level10_rename_card() from public,anon,authenticated;
create trigger ak_level10_card after insert or update of level on public.ak_wallets for each row execute function public.ak_level10_rename_card();
-- Backfill once, from server-owned progress only.
update public.ak_profiles p set rename_cards=rename_cards+1,level10_card_granted=true from public.ak_wallets w where p.uid=w.uid and w.level>=10 and not p.level10_card_granted;
create function public.ak_player_profile() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();result jsonb;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501';end if;
 perform public.ak_shop_state();
 select jsonb_build_object('uid',p.uid,'playerId',p.player_id,'name',p.name,'avatar',p.avatar,'createdAt',p.created_at,'renameCards',p.rename_cards,'level10CardGranted',p.level10_card_granted,'level',w.level,'stars',w.stars,'lives',w.lives,'coins',w.coins,'gems',w.gems,'inventory',jsonb_build_object('hammer',i.hammer,'arrow',i.arrow,'cannon',i.cannon,'shuffle',i.shuffle)) into result
 from public.ak_profiles p join public.ak_wallets w using(uid) join public.ak_inventory i using(uid) where p.uid=u;
 return result;
end $$;
-- Retain old RPC signature, but it can no longer change a name without a card.
create or replace function public.ak_update_cosmetics(p_name text,p_avatar integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();p public.ak_profiles%rowtype;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_name is null or char_length(trim(p_name)) not between 1 and 24 or p_name ~ '[[:cntrl:]<>]' or p_avatar is null or p_avatar not between 0 and 20 then raise exception 'Invalid profile' using errcode='22023';end if;
 perform 1 from public.ak_wallets where uid=u for update;
 select * into p from public.ak_profiles where uid=u for update;
 if not found then raise exception 'Initialize profile first';end if;
 if trim(p_name)<>p.name and p.rename_cards<1 then raise exception 'Rename card required' using errcode='P0001';end if;
 update public.ak_profiles set name=trim(p_name),avatar=p_avatar,rename_cards=rename_cards-case when trim(p_name)<>p.name then 1 else 0 end,updated_at=now() where uid=u;
 return public.ak_player_profile();
end $$;
-- Atomic idempotent rename/card purchase; avoids double card use on unknown transport outcomes.
create table public.ak_identity_receipts (
 uid uuid not null references public.ak_profiles(uid) on delete cascade,request_id uuid not null,
 action text not null check(action in ('buy_card','rename')),value text not null,created_at timestamptz not null default now(),primary key(uid,request_id)
);
alter table public.ak_identity_receipts enable row level security;
revoke all on public.ak_identity_receipts from anon,authenticated;
grant select on public.ak_identity_receipts to authenticated;
create policy ak_identity_receipt_owner on public.ak_identity_receipts for select to authenticated using(uid=(select auth.uid()));
create function public.ak_identity_action(p_request_id uuid,p_action text,p_value text default '') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();p public.ak_profiles%rowtype;r public.ak_identity_receipts%rowtype;balance bigint;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_request_id is null or p_action is null or p_action not in ('buy_card','rename') or p_value is null then raise exception 'Invalid request' using errcode='22023';end if;
 if (p_action='buy_card' and p_value<>'') or (p_action='rename' and (char_length(trim(p_value)) not between 1 and 24 or p_value ~ '[[:cntrl:]<>]')) then raise exception 'Invalid request' using errcode='22023';end if;
 -- Common economy lock order: wallet then profile, consistent with purchases and progression.
 select gems into balance from public.ak_wallets where uid=u for update;
 if not found then raise exception 'Initialize profile first' using errcode='22023';end if;
 select * into p from public.ak_profiles where uid=u for update;
 select * into r from public.ak_identity_receipts where uid=u and request_id=p_request_id;
 if found then
  if r.action<>p_action or r.value<>trim(p_value) then raise exception 'Request conflict' using errcode='22023';end if;
  return jsonb_build_object('requestId',p_request_id,'action',p_action,'value',trim(p_value),'duplicate',true);
 end if;
 if p_action='buy_card' then
  if balance<100 then raise exception 'Insufficient funds' using errcode='P0001';end if;
  update public.ak_wallets set gems=gems-100,updated_at=now() where uid=u;
  update public.ak_profiles set rename_cards=rename_cards+1,updated_at=now() where uid=u;
 else
  if p.name=trim(p_value) then raise exception 'Choose a different name' using errcode='22023';end if;
  if p.rename_cards<1 then raise exception 'Rename card required' using errcode='P0001';end if;
  update public.ak_profiles set name=trim(p_value),rename_cards=rename_cards-1,updated_at=now() where uid=u;
 end if;
 insert into public.ak_identity_receipts(uid,request_id,action,value) values(u,p_request_id,p_action,trim(p_value));
 return jsonb_build_object('requestId',p_request_id,'action',p_action,'value',trim(p_value),'duplicate',false);
end $$;
revoke all on function public.ak_player_profile(),public.ak_identity_action(uuid,text,text) from public,anon;
grant execute on function public.ak_player_profile(),public.ak_identity_action(uuid,text,text) to authenticated;
