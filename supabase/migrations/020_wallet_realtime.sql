-- Publish only the owner-readable wallet. Do not weaken RLS or expose social rows.
-- Idempotent metadata change; does not modify balances, receipts or player progress.
do $$
begin
 if not exists(select 1 from pg_publication where pubname='supabase_realtime') then
  raise exception 'supabase_realtime publication unavailable';
 end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='ak_wallets') then
  alter publication supabase_realtime add table public.ak_wallets;
 end if;
end $$;
