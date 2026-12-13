import {getSupabase} from './client.js';
export function createCollectionService({getClient=getSupabase,storage=()=>localStorage,makeId=()=>crypto.randomUUID()}={}){
 const inflight=new Set(),key=uid=>`arab-kingdom-collection-intent-v1:${uid}`,fail=code=>Object.assign(new Error(code),{code});
 function pending(uid){try{const r=JSON.parse(storage().getItem(key(uid)));if(!r)return null;if(r.uid!==uid||!['pack','set','tier','equip'].includes(r.op)||!r.data||typeof r.data!=='object'||!/^[0-9a-f-]{36}$/i.test(r.id))throw Error();return r;}catch{throw fail('LOCAL_INTENT_UNREADABLE');}}
 async function state(uid){const c=await getClient(),{data,error}=await c.rpc('ak_collection',{p_op:'state'});if(error)throw error;if(data?.uid!==uid)throw fail('ACCOUNT_CHANGED');return data;}
 async function run(uid,op,data){
  if(inflight.has(uid))throw fail('PURCHASE_BUSY');inflight.add(uid);
  try{
   if(!['pack','set','tier','equip'].includes(op))throw fail('INVALID_OPERATION');
   const c=await getClient(),auth=await c.auth.getUser();if(auth.error)throw auth.error;if(auth.data.user?.id!==uid)throw fail('ACCOUNT_CHANGED');
   let p=pending(uid);if(p&&(p.op!==op||JSON.stringify(p.data)!==JSON.stringify(data)))throw fail('PURCHASE_PENDING');
   if(!p){p={uid,op,data,id:makeId()};try{storage().setItem(key(uid),JSON.stringify(p));}catch{throw fail('LOCAL_SAVE_FAILED');}}
   const result=await c.rpc('ak_collection',{p_op:p.op,p_data:p.data,p_request_id:p.id});
   if(result.error){if(['22023','P0001','42501'].includes(result.error.code)){try{storage().removeItem(key(uid));}catch{}}throw result.error;}
   const r=result.data;if(r?.uid!==uid||r?.requestId!==p.id||r?.operation!==p.op||typeof r?.duplicate!=='boolean')throw fail('ACK_UNCERTAIN');
   const current=await c.auth.getUser();if(current.error||current.data.user?.id!==uid)throw fail('ACCOUNT_CHANGED');
   try{storage().removeItem(key(uid));}catch{}return r;
  }finally{inflight.delete(uid);}
 }
 return {state,pending,run};
}
export const collection=createCollectionService();
export const cardPath=n=>`assets/cards/set_${String(Math.ceil(n/6)).padStart(2,'0')}_c${String((n-1)%6+1).padStart(2,'0')}.webp`;
let artReady;
export function loadCardArt(){return artReady||=(Promise.all(Array.from({length:72},(_,i)=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>img.naturalWidth?resolve():reject(Error('CARD_ART_MISSING'));img.onerror=()=>reject(Error('CARD_ART_MISSING'));img.src=cardPath(i+1);}))).catch(e=>{artReady=null;throw e;}));}
