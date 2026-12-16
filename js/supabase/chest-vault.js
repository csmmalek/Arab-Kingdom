import {getSupabase} from './client.js';
import {boundedRequest} from './request.js';
import {vaultIntent,readVaultIntent,vaultAcknowledged} from '../core/chest-vault.js';
const fail=code=>Object.assign(Error(code),{code});
export function createVaultService({getClient=getSupabase,storage=()=>localStorage,makeId=()=>crypto.randomUUID()}={}){
 const flights=new Set(),key=uid=>`arab-kingdom-vault-intent-v1:${uid}`;
 function pending(uid){try{return readVaultIntent(JSON.parse(storage().getItem(key(uid))),uid);}catch{throw fail('VAULT_LOCAL_RECORD');}}
 async function identity(c,uid){const auth=await boundedRequest(c.auth.getUser());if(auth.error)throw auth.error;if(auth.data?.user?.id!==uid)throw fail('ACCOUNT_CHANGED');}
 async function state(uid){const c=await getClient();await identity(c,uid);const r=await boundedRequest(c.rpc('ak_vault_state'));if(r.error)throw r.error;await identity(c,uid);if(r.data?.uid!==uid||!Array.isArray(r.data.chests)||!Number.isFinite(Date.parse(r.data.serverNow)))throw fail('VAULT_INVALID_STATE');return r.data;}
 async function act(uid,tier,action){
  if(flights.has(uid))throw fail('VAULT_BUSY');flights.add(uid);
  try{
   const c=await getClient();await identity(c,uid);let intent=pending(uid);
   if(intent&&(intent.tier!==tier||intent.action!==action))throw fail('VAULT_PENDING');
   if(!intent){intent=vaultIntent(uid,tier,action,makeId());try{storage().setItem(key(uid),JSON.stringify(intent));}catch{throw fail('VAULT_LOCAL_RECORD');}}
   const r=await boundedRequest(c.rpc('ak_vault_action',{p_request_id:intent.requestId,p_tier:intent.tier,p_action:intent.action}));
   if(r.error){if(['22023','P0001','42501'].includes(r.error.code)){try{storage().removeItem(key(uid));}catch{/* Same request remains safe. */}}throw r.error;}
   if(!vaultAcknowledged(intent,r.data))throw fail('VAULT_ACK_UNCERTAIN');
   await identity(c,uid);try{storage().removeItem(key(uid));}catch{/* Duplicate receipt will safely confirm again. */}
   return r.data;
  }finally{flights.delete(uid);}
 }
 return {state,act,pending};
}
export const chestVault=createVaultService();
export function vaultMessage(error,en=false){
 const messages={VAULT_PENDING:['أكّد طلب الصندوق المعلق أولًا.','Confirm the pending chest request first.'],VAULT_LOCAL_RECORD:['تعذر قراءة أو حفظ سجل الطلب؛ لم يُرسل طلب جديد.','Cannot read or save the request record; no new request sent.'],ACCOUNT_CHANGED:['تغيّر الحساب؛ أغلق النافذة وافتحها مجددًا.','Account changed; close and reopen.'],'Chest locked':['الصندوق مقفل حتى إكمال الانتصارات الموثقة.','Complete more verified victories to earn this chest.'],'Chest not ready':['لم ينتهِ وقت الفتح على السيرفر بعد.','The server opening timer has not finished.'],'No chest keys':['لا توجد مفاتيح كافية.','Not enough chest keys.'],'Another chest is unlocking':['يوجد صندوق آخر قيد الفتح؛ انتظر أو استخدم مفتاحًا.','Another chest is unlocking; wait or use a key.'],'Chest already opened':['جُمعت مكافأة هذا الصندوق مسبقًا.','This chest reward was already claimed.']};
 return messages[error?.code]?.[en?1:0]||messages[error?.message]?.[en?1:0]||(en?'Could not confirm. Retry the same pending request; do not clear app data.':'تعذر التأكيد. أعد نفس الطلب المعلق ولا تمسح بيانات التطبيق.');
}
