import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {purchaseIntent,readPurchaseIntent,acknowledgedPurchase} from '../js/core/purchase-intent.js';
import {createCommerceService,commerceMessage} from '../js/supabase/commerce.js';
import {COIN_PACKS,CHESTS} from '../js/core/commerce.js';
import {CONFIG} from '../js/config/game.js';
const uid='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333';
function fixture(){
 const data=new Map(),calls=[];let failure=null,who=uid,generated=0;
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const client={auth:{getUser:async()=>({data:{user:{id:who}}})},rpc:async(name,args)=>{calls.push({name,args});return failure?{error:failure}:{data:{requestId:args.p_request_id,itemId:args.p_item_id,duplicate:calls.length>1}};}};
 const deps={getClient:async()=>client,storage:()=>storage,makeId:()=>{generated++;return id;}};
 return {service:createCommerceService(deps),deps,storage,data,calls,fail:v=>failure=v,identity:v=>who=v,generated:()=>generated};
}
test('purchase envelope validates owner, identifiers and acknowledgement without balance payloads',()=>{
 const intent=purchaseIntent(uid,'coin:c500',id,0);assert.equal(readPurchaseIntent(null,uid),null);assert.deepEqual(readPurchaseIntent(intent,uid),intent);
 assert.throws(()=>readPurchaseIntent(intent,other));assert.throws(()=>purchaseIntent(uid,'cash:1000',id));assert.throws(()=>purchaseIntent(uid,'tool:hammer','bad'));
 assert.equal(acknowledgedPurchase(intent,{requestId:id,itemId:'coin:c500',duplicate:false}),true);
 assert.equal(acknowledgedPurchase(intent,{requestId:id,itemId:'coin:c1500',duplicate:false}),false);
 assert.equal(Object.keys(intent).includes('rewards'),false);
});
test('transport failure persists one request ID across reload and blocks unrelated purchases',async()=>{
 const f=fixture();f.fail({message:'network disconnected'});
 await assert.rejects(f.service.purchase(uid,'coin:c500'));
 assert.equal(f.service.pendingPurchase(uid).requestId,id);assert.equal(f.generated(),1);
 const reloaded=createCommerceService(f.deps);await assert.rejects(reloaded.purchase(uid,'tool:hammer'),e=>e.code==='PURCHASE_PENDING');
 f.fail(null);const receipt=await reloaded.purchase(uid,'coin:c500');assert.equal(receipt.duplicate,true);
 assert.equal(f.calls.length,2);assert.equal(f.calls[0].args.p_request_id,f.calls[1].args.p_request_id);assert.equal(reloaded.pendingPurchase(uid),null);assert.equal(f.generated(),1);
});
test('definitive SQL failure removes retry record; mismatched acknowledgements do not',async()=>{
 const f=fixture();f.fail({code:'P0001',message:'Insufficient funds'});await assert.rejects(f.service.purchase(uid,'coin:c500'));assert.equal(f.service.pendingPurchase(uid),null);
 f.fail(null);const bad=fixture();bad.deps.getClient=async()=>({auth:{getUser:async()=>({data:{user:{id:uid}}})},rpc:async()=>({data:{requestId:id,itemId:'wrong',duplicate:false}})});
 const service=createCommerceService(bad.deps);await assert.rejects(service.purchase(uid,'coin:c500'),e=>e.code==='ACK_UNCERTAIN');assert.equal(service.pendingPurchase(uid).requestId,id);
});
test('storage errors and changed accounts prevent any purchase RPC',async()=>{
 const f=fixture();f.identity(other);await assert.rejects(f.service.purchase(uid,'coin:c500'),e=>e.code==='ACCOUNT_CHANGED');assert.equal(f.calls.length,0);
 f.identity(uid);f.storage.setItem=()=>{throw Error('quota');};await assert.rejects(f.service.purchase(uid,'coin:c500'),e=>e.code==='LOCAL_SAVE_FAILED');assert.equal(f.calls.length,0);
 f.data.set(`arab-kingdom-purchase-pending-v1:${uid}`,'not json');assert.throws(()=>f.service.pendingPurchase(uid),e=>e.code==='LOCAL_INTENT_UNREADABLE');
});
test('in-flight guard rejects a second same-owner request before another RPC',async()=>{
 let release;const promise=new Promise(r=>release=r),f=fixture();
 f.deps.getClient=async()=>({auth:{getUser:async()=>{await promise;return {data:{user:{id:uid}}};}},rpc:async(_name,args)=>({data:{requestId:args.p_request_id,itemId:args.p_item_id,duplicate:false}})});
 const service=createCommerceService(f.deps),first=service.purchase(uid,'coin:c500');
 await assert.rejects(service.purchase(uid,'coin:c500'),e=>e.code==='PURCHASE_BUSY');release();await first;
});
test('deployed migration catalog is generated from existing pack/chest/pricing definitions',()=>{
 const sql=readFileSync(new URL('../supabase/migrations/002_commerce.sql',import.meta.url),'utf8');
 for(const p of COIN_PACKS)assert.ok(sql.includes(`('coin:${p.id}','gems',${p.gems},'${JSON.stringify({coins:p.coins})}'::jsonb)`));
 for(const p of CHESTS)assert.ok(sql.includes(`('chest:${p.id}','${p.currency}',${p.cost},'${JSON.stringify(p.rewards)}'::jsonb)`));
 for(const id of ['hammer','arrow','cannon','shuffle'])assert.ok(sql.includes(`('tool:${id}','coins',${CONFIG.prices[id]},`));
 assert.match(sql,/for update/);assert.match(sql,/primary key\(uid,request_id\)/);assert.match(sql,/receipt.item_id<>p_item_id/);
 assert.match(sql,/revoke all on.*from public,anon/);
 assert.equal(commerceMessage({code:'P0001',message:'Insufficient funds'},true),'Not enough currency.');
 assert.doesNotMatch(commerceMessage({message:'SECRET_DATABASE_PASSWORD'},true),/SECRET_DATABASE_PASSWORD/);
});
test('purchase acknowledged after account switch is not applied to the new account; original intent is retained',async()=>{
 const f=fixture();let who=uid;
 const service=createCommerceService({...f.deps,getClient:async()=>({auth:{getUser:async()=>({data:{user:{id:who}}})},rpc:async(_name,args)=>{who=other;return {data:{requestId:args.p_request_id,itemId:args.p_item_id,duplicate:false}};}})});
 await assert.rejects(service.purchase(uid,'coin:c500'),e=>e.code==='ACCOUNT_CHANGED');assert.equal(service.pendingPurchase(uid).requestId,id);
});
