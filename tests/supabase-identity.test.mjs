import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createIdentityService} from '../js/supabase/identity.js';
const uid='11111111-1111-4111-8111-111111111111',requestId='33333333-3333-4333-8333-333333333333';
function setup(){
 const map=new Map(),calls=[];let failure=null,user=uid;
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const client={auth:{getUser:async()=>({data:{user:{id:user}}})},rpc:async(name,args)=>{calls.push(args);return failure?{error:failure}:{data:{requestId:args.p_request_id,action:args.p_action,value:args.p_value,duplicate:calls.length>1}};}};
 const deps={getClient:async()=>client,storage:()=>storage,makeId:()=>requestId};
 return {service:createIdentityService(deps),deps,calls,storage,map,fail:v=>failure=v,user:v=>user=v};
}
test('identity retry survives reload and reuses identical id without repeating card charge intent',async()=>{
 const f=setup();f.fail({message:'connection interrupted'});await assert.rejects(f.service.run(uid,'buy_card'));assert.equal(f.service.pending(uid).requestId,requestId);
 const next=createIdentityService(f.deps);await assert.rejects(next.run(uid,'rename','Royal'),e=>e.code==='PURCHASE_PENDING');
 f.fail(null);const result=await next.run(uid,'buy_card');assert.equal(result.duplicate,true);assert.deepEqual(f.calls[0],f.calls[1]);assert.equal(next.pending(uid),null);
});
test('rename rejects invalid names locally and never submits arbitrary balance/card data',async()=>{
 const f=setup();for(const name of ['','<script>','X\nY','x'.repeat(25)])await assert.rejects(f.service.run(uid,'rename',name));assert.equal(f.calls.length,0);
 await f.service.run(uid,'rename',' Royal ');assert.deepEqual(f.calls[0],{p_request_id:requestId,p_action:'rename',p_value:'Royal'});
});
test('identity account guard, local write failure and SQL rejection are fail-closed',async()=>{
 const f=setup();f.user('other');await assert.rejects(f.service.run(uid,'buy_card'),e=>e.code==='ACCOUNT_CHANGED');assert.equal(f.calls.length,0);
 f.user(uid);f.fail({code:'P0001',message:'Insufficient funds'});await assert.rejects(f.service.run(uid,'buy_card'));assert.equal(f.service.pending(uid),null);
 f.storage.setItem=()=>{throw Error('quota');};await assert.rejects(f.service.run(uid,'buy_card'),e=>e.code==='LOCAL_SAVE_FAILED');assert.equal(f.calls.length,1);
});
test('identity SQL enforces seven digits, bounded unique allocation and one server milestone grant',()=>{
 const sql=readFileSync(new URL('../supabase/migrations/003_player_identity.sql',import.meta.url),'utf8');
 assert.match(sql,/maxvalue 9999999.*no cycle/);assert.match(sql,/player_id integer not null.*unique check\(player_id between 1000000 and 9999999\)/);
 assert.match(sql,/not level10_card_granted/);assert.match(sql,/after insert or update of level/);
 assert.match(sql,/balance<100/);assert.match(sql,/gems=gems-100/);assert.match(sql,/Rename card required/);assert.match(sql,/primary key\(uid,request_id\)/);
});
