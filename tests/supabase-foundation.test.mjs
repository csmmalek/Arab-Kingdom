import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SUPABASE} from '../js/config/supabase.js';
import {supabaseMessage} from '../js/supabase/client.js';
test('Supabase client ships only a publishable key, not a server credential',()=>{
 assert.match(SUPABASE.publishableKey,/^sb_publishable_/);assert.match(SUPABASE.url,/^https:\/\/[a-z]+\.supabase\.co$/);
 const client=readFileSync(new URL('../js/supabase/client.js',import.meta.url),'utf8');
 assert.match(client,/detectSessionInUrl:false/);assert.match(client,/storageKey:'arab-kingdom-supabase-auth-v1'/);
 assert.doesNotMatch(client,/service_role|sb_secret_|applyServerProfile/);
});
test('database foundation denies client wallet writes and pins RPC search paths',()=>{
 const sql=readFileSync(new URL('../supabase/migrations/001_accounts.sql',import.meta.url),'utf8');
 assert.equal((sql.match(/enable row level security/g)||[]).length,2);
 assert.match(sql,/revoke all on table public.ak_profiles,public.ak_wallets from anon,authenticated/);
 assert.equal((sql.match(/security definer set search_path=''/g)||[]).length,2);
 assert.match(sql,/using\(uid=\(select auth.uid\(\)\)\)/);
 assert.match(sql,/on conflict\(uid\) do nothing/);assert.doesNotMatch(sql,/grant (update|insert|all).*to authenticated/i);
});
test('errors never reveal database details, tokens, or raw server messages',()=>{
 assert.equal(supabaseMessage({message:'secret postgres password leaked'},true),'Could not complete the request. Try again.');
 assert.match(supabaseMessage({code:'email_not_confirmed'},true),/Confirm/);
 assert.match(supabaseMessage({status:429},true),/wait/);
 assert.match(supabaseMessage({message:'Failed to fetch'},true),/connection/);
});
