import {boundedRequest} from './request.js';
import {getSupabase} from './client.js';
export function createIdentityService({getClient=getSupabase,storage=()=>localStorage,makeId=()=>crypto.randomUUID()}={}){
 const busy=new Set(),key=uid=>`arab-kingdom-identity-pending-v1:${uid}`;
 const fail=code=>Object.assign(new Error(code),{code});
 function pending(uid){
  try{const p=JSON.parse(storage().getItem(key(uid)));if(!p)return null;
   if(p.uid!==uid||!['buy_card','rename'].includes(p.action)||typeof p.value!=='string'||!/^[0-9a-f-]{36}$/i.test(p.requestId))throw Error();return p;
  }catch{throw fail('LOCAL_INTENT_UNREADABLE');}
 }
 async function profile(uid){const c=await getClient(),{data,error}=await boundedRequest(c.rpc('ak_player_profile'));if(error)throw error;if(data?.uid!==uid)throw fail('ACCOUNT_CHANGED');return data;}
 async function run(uid,action,value=''){
  if(busy.has(uid))throw fail('PURCHASE_BUSY');busy.add(uid);
  try{
   if(!['buy_card','rename'].includes(action)||typeof value!=='string'||(action==='buy_card'&&value!==''))throw fail('22023');
   value=value.trim();if(action==='rename'&&(!value||value.length>24||/[<>\p{Cc}]/u.test(value)))throw fail('22023');
   const c=await getClient(),{data,error}=await boundedRequest(c.auth.getUser());if(error)throw error;if(data.user?.id!==uid)throw fail('ACCOUNT_CHANGED');
   let p=pending(uid);if(p&&(p.action!==action||p.value!==value))throw fail('PURCHASE_PENDING');
   if(!p){p={uid,action,value,requestId:makeId()};try{storage().setItem(key(uid),JSON.stringify(p));}catch{throw fail('LOCAL_SAVE_FAILED');}}
   const result=await boundedRequest(c.rpc('ak_identity_action',{p_request_id:p.requestId,p_action:p.action,p_value:p.value}));
   if(result.error){if(['22023','P0001','42501'].includes(result.error.code)){try{storage().removeItem(key(uid));}catch{}}throw result.error;}
   const r=result.data;if(r?.requestId!==p.requestId||r?.action!==p.action||r?.value!==p.value||typeof r?.duplicate!=='boolean')throw fail('ACK_UNCERTAIN');
   const current=await boundedRequest(c.auth.getUser());if(current.error)throw current.error;if(current.data.user?.id!==uid)throw fail('ACCOUNT_CHANGED');
   try{storage().removeItem(key(uid));}catch{}return r;
  }finally{busy.delete(uid);}
 }
 return {pending,profile,run};
}
export const identity=createIdentityService();
