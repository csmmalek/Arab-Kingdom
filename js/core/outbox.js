import {readReplay} from './replay.js';
// Durable intent queue, never a client-authoritative wallet or reward proof.
const fail=code=>Object.assign(new Error(code),{code});
export function validOperation(item){
 if(!item||typeof item.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(item.id)||typeof item.owner!=='string'||!item.owner||!Number.isSafeInteger(item.createdAt)||item.createdAt<0||!['pending','confirmed','rejected'].includes(item.status))return false;
 const p=item.payload;
 if(item.kind==='daily')return p?.chestType==='daily_gift'&&/^\d{4}-\d{2}-\d{2}$/.test(item.day);
 if(item.kind==='verified')return p&&/^[0-9a-f-]{36}$/i.test(p.sessionId||'')&&!!readReplay(p.replay);
 if(item.kind==='result')return p&&typeof p.sessionId==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(p.sessionId)&&Number.isInteger(p.level)&&p.level>=1&&p.level<=500&&typeof p.won==='boolean'&&Number.isInteger(p.stars)&&p.stars>=0&&p.stars<=3&&Number.isInteger(p.movesLeft)&&p.movesLeft>=0&&p.movesLeft<=1000;
 return false;
}
export function createOutbox({storage,currentOwner,online,send,now=Date.now,onChange=()=>{}}){
 const key=owner=>`arab-kingdom-outbox-v1:${owner}`;let running=null;
 function read(owner){
  const raw=storage.getItem(key(owner));if(!raw)return [];
  let parsed;try{parsed=JSON.parse(raw);}catch{throw fail('outbox/storage-corrupt');}
  if(!Array.isArray(parsed)||parsed.length>100||!parsed.every(i=>validOperation(i)&&i.owner===owner))throw fail('outbox/storage-corrupt');return parsed;
 }
 function write(owner,items){storage.setItem(key(owner),JSON.stringify(items));onChange();}
 function enqueue(kind,payload,id,day=''){
  const owner=currentOwner();if(!owner)throw fail('outbox/auth-required');
  const items=read(owner),existing=items.find(i=>i.id===id||(kind==='daily'&&i.kind==='daily'&&i.day===day));
  if(existing){if(existing.kind!==kind||JSON.stringify(existing.payload)!==JSON.stringify(payload))throw fail('outbox/request-conflict');return existing;}
  const item={id,kind,payload:structuredClone(payload),owner,day,createdAt:now(),status:'pending',attempts:0,lastError:''};if(!validOperation(item))throw fail('outbox/invalid-operation');
  const retained=items.filter(i=>i.status==='pending').concat(items.filter(i=>i.status!=='pending').slice(-30));
  if(retained.length>=100)throw fail('outbox/full');write(owner,[...retained,item]);return item;
 }
 async function flush(){
  if(running)return running;
  running=(async()=>{
   const owner=currentOwner(),responses=new Map();if(!owner||!online())return responses;
   for(const original of read(owner).filter(i=>i.status==='pending')){
    if(currentOwner()!==owner||!online())break;
    // Old unconfirmed daily requests never become an accidental claim for a later UTC day.
    const items=read(owner),item=items.find(i=>i.id===original.id);if(!item||item.status!=='pending')continue;
    if(item.kind==='daily'&&item.day!==new Date(now()).toISOString().slice(0,10)){item.status='rejected';item.lastError='outbox/day-expired';write(owner,items);continue;}
    item.attempts=Math.min(100000,(item.attempts||0)+1);write(owner,items);
    try{
     const response=await send(item);const latest=read(owner),saved=latest.find(i=>i.id===item.id);
     if(saved){saved.status='confirmed';saved.lastError='';write(owner,latest);}responses.set(item.id,response);
    }catch(error){
     const code=String(error?.code||'unknown').replace(/^functions\//,'');
     const latest=read(owner),saved=latest.find(i=>i.id===item.id);if(!saved)continue;
     const terminal=['invalid-argument','permission-denied','failed-precondition','not-found','already-exists'].includes(code);
     saved.status=terminal?'rejected':'pending';saved.lastError=terminal?`server/${code}`:'outbox/retry';write(owner,latest);
     if(!terminal)break;
    }
   }
   return responses;
  })().finally(()=>{running=null;});return running;
 }
 async function submit(kind,payload,id,day){
  const item=enqueue(kind,payload,id,day);if(item.status==='confirmed')throw fail('outbox/already-confirmed');if(item.status==='rejected')throw fail('outbox/rejected');
  let results=await flush();if(currentOwner()!==item.owner)throw fail('outbox/account-changed');
  // A submission may join a flush whose snapshot predates its enqueue (or was
  // flushing another account). Send the untouched new item, not a 60s delay.
  const after=read(item.owner).find(i=>i.id===item.id);
  if(!results.has(item.id)&&after?.status==='pending'&&!after.attempts){results=await flush();if(currentOwner()!==item.owner)throw fail('outbox/account-changed');}
  if(results.has(item.id))return results.get(item.id);
  const saved=read(item.owner).find(i=>i.id===item.id);throw fail(saved?.status==='rejected'?'outbox/rejected':'outbox/pending');
 }
 return {read,enqueue,flush,submit};
}
