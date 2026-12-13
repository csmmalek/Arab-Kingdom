import test from 'node:test';import assert from 'node:assert/strict';
import {createWheelService,wheelMessage} from '../js/supabase/wheel.js';
const alice='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',bob='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',id='11111111-1111-4111-8111-111111111111';
function fixture(){let uid=alice,calls=[],lost=false;const values=new Map();let serverCalls=0;
 const client={auth:{getUser:async()=>({data:{user:uid?{id:uid}:null}})},rpc:async(name,args)=>{calls.push({name,args});serverCalls++;if(lost){lost=false;throw new TypeError('fetch failed');}return {data:{uid:alice,requestId:args?.p_request_id,paid:args?.p_paid,prizeIndex:0,prize:{id:'coins150'}}};}};
 const storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const service=createWheelService({getClient:async()=>client,storage:()=>storage,makeId:()=>id});
 return {service,client,storage,values,calls,setUser:v=>uid=v,lose:()=>lost=true,get serverCalls(){return serverCalls;}};
}
test('wheel transport failure retries exact durable request ID and paid mode; only acknowledgement clears it',async()=>{
 const f=fixture();f.lose();await assert.rejects(f.service.spin(alice,true));assert.equal(f.service.pending(alice).paid,true);
 await f.service.spin(alice,false);assert.equal(f.calls[0].args.p_request_id,id);assert.deepEqual(f.calls[0].args,f.calls[1].args);assert.equal(f.service.pending(alice),null);
});
test('wheel blocks changed identity and local storage failures before submitting a new spin',async()=>{
 const f=fixture();f.setUser(bob);await assert.rejects(f.service.spin(alice),{code:'ACCOUNT_CHANGED'});assert.equal(f.serverCalls,0);
 const broken=createWheelService({getClient:async()=>f.client,storage:()=>({getItem:()=>null,setItem:()=>{throw Error();}}),makeId:()=>id});
 f.setUser(alice);await assert.rejects(broken.spin(alice),{code:'LOCAL_SAVE_FAILED'});assert.equal(f.serverCalls,0);
});
test('wheel rejects conflicting acknowledgement and keeps the recovery intent',async()=>{
 const f=fixture();f.client.rpc=async()=>({data:{uid:alice,requestId:id,paid:false,prizeIndex:0,prize:{id:'forged'}}});await assert.rejects(f.service.spin(alice),{code:'ACK_UNCERTAIN'});assert.ok(f.service.pending(alice));
});
test('wheel definitive SQL rejection removes intent; duplicate UI submission is single-flight',async()=>{
 const f=fixture();let release;f.client.rpc=()=>new Promise(resolve=>release=resolve);const first=f.service.spin(alice);
 await new Promise(r=>setTimeout(r,0));await assert.rejects(f.service.spin(alice),{code:'WHEEL_BUSY'});release({error:{code:'P0001',message:'Insufficient funds'}});await assert.rejects(first);assert.equal(f.service.pending(alice),null);
 assert.match(wheelMessage({message:'Insufficient funds'}),/غير كافية/);
});
test('wheel migration declares owner-only atomic receipts and UI has no Firebase callable',async()=>{
 const {readFileSync}=await import('node:fs');const sql=readFileSync(new URL('../supabase/migrations/004_wheel.sql',import.meta.url),'utf8');
 assert.match(sql,/primary key\(uid,request_id\)/);assert.match(sql,/for update/);assert.match(sql,/enable row level security/);assert.match(sql,/grant execute.*to authenticated/);assert.match(sql,/Request conflict/);
 const ui=readFileSync(new URL('../js/ui/wheel.js',import.meta.url),'utf8');assert.doesNotMatch(ui,/from ['"].*firebase\//);assert.doesNotMatch(ui,/applyServerProfile/);
 const prizes=JSON.parse(sql.match(/'(\[\{"id":"coins150".*?\])'::jsonb/s)[1]);const {PRIZES}=await import('../js/core/wheel.js');assert.deepEqual(prizes.map(p=>p.id),PRIZES.map(p=>p.id));
});
