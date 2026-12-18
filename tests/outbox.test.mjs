import test from 'node:test';
import assert from 'node:assert/strict';
import {createOutbox} from '../js/core/outbox.js';
function fixture(){const data=new Map(),calls=[];let uid='alice',connected=false,error=null,time=Date.UTC(2026,11,10,12);
 const storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const deps={storage,currentOwner:()=>uid,online:()=>connected,now:()=>time,send:async item=>{calls.push(structuredClone(item));if(error)throw error;return {ok:true};}};
 return {box:createOutbox(deps),deps,data,calls,storage,uid:v=>uid=v,online:v=>connected=v,fail:v=>error=v,time:v=>time=v};}
test('offline daily request persists across reload; semantic-day deduplication and exact request ID retry',async()=>{
 const f=fixture();await assert.rejects(f.box.submit('daily',{chestType:'daily_gift'},'request-1','2026-12-10'),e=>e.code==='outbox/pending');assert.equal(f.calls.length,0);
 const next=createOutbox(f.deps);const same=next.enqueue('daily',{chestType:'daily_gift'},'different-id','2026-12-10');assert.equal(same.id,'request-1');
 f.online(true);await next.flush();assert.equal(f.calls.length,1);assert.equal(f.calls[0].id,'request-1');assert.equal(next.read('alice')[0].status,'confirmed');await next.flush();assert.equal(f.calls.length,1);
});
test('transient internal error stays pending; terminal validation rejection is retained without infinite retry',async()=>{
 const f=fixture();f.online(true);f.fail({code:'functions/internal'});await assert.rejects(f.box.submit('daily',{chestType:'daily_gift'},'r','2026-12-10'));assert.equal(f.box.read('alice')[0].status,'pending');
 f.fail({code:'functions/failed-precondition'});await f.box.flush();assert.equal(f.box.read('alice')[0].status,'rejected');await f.box.flush();assert.equal(f.calls.length,2);
});
test('owner isolation and expired daily requests prevent another account/day from claiming',async()=>{
 const f=fixture();f.box.enqueue('daily',{chestType:'daily_gift'},'r','2026-12-10');f.uid('bob');f.online(true);await f.box.flush();assert.equal(f.calls.length,0);f.uid('alice');f.time(Date.UTC(2026,11,11));await f.box.flush();assert.equal(f.calls.length,0);assert.equal(f.box.read('alice')[0].status,'rejected');
});
test('storage failure prevents network send and malformed queue is never discarded',async()=>{
 const f=fixture();f.online(true);f.storage.setItem=()=>{throw Error('quota');};await assert.rejects(f.box.submit('daily',{chestType:'daily_gift'},'r','2026-12-10'));assert.equal(f.calls.length,0);
 f.data.set('arab-kingdom-outbox-v1:alice','broken');assert.throws(()=>f.box.read('alice'),e=>e.code==='outbox/storage-corrupt');assert.equal(f.data.get('arab-kingdom-outbox-v1:alice'),'broken');
});
test('result queue requires a server session ID and keeps original proof fields',async()=>{
 const f=fixture(),p={sessionId:'session1',level:10,won:true,stars:3,movesLeft:5};await assert.rejects(f.box.submit('result',{...p,sessionId:''},'result0'),e=>e.code==='outbox/invalid-operation');
 await assert.rejects(f.box.submit('result',p,'result1'));f.online(true);await f.box.flush();assert.deepEqual(f.calls[0].payload,p);
});
test('single flight flush prevents duplicate sends during reconnect events',async()=>{
 const f=fixture();f.box.enqueue('daily',{chestType:'daily_gift'},'r','2026-12-10');f.online(true);let release;const gate=new Promise(r=>release=r);f.deps.send=async item=>{f.calls.push(item);await gate;return {ok:true};};const box=createOutbox(f.deps);const a=box.flush(),b=box.flush();release();await Promise.all([a,b]);assert.equal(f.calls.length,1);
});
test('a request enqueued during another flush is sent without waiting for a background timer',async()=>{
 const f=fixture();f.online(true);let release;const gate=new Promise(r=>release=r),calls=[];let first=true;
 const box=createOutbox({...f.deps,send:async item=>{calls.push(item.id);if(first){first=false;await gate;}return {ok:true};}});
 box.enqueue('daily',{chestType:'daily_gift'},'first','2026-12-10');const flushing=box.flush();
 const pending=box.submit('result',{sessionId:'s',level:1,won:false,stars:0,movesLeft:0},'second');release();await flushing;await pending;
 assert.deepEqual(calls,['first','second']);assert.equal(box.read('alice')[1].status,'confirmed');
});
test('same request ID cannot silently acknowledge a different payload',()=>{const f=fixture();const payload={sessionId:'s',level:1,won:false,stars:0,movesLeft:0};f.box.enqueue('result',payload,'same');assert.throws(()=>f.box.enqueue('result',{...payload,level:2},'same'),e=>e.code==='outbox/request-conflict');});
