import {boundedRequest} from './request.js';
import {getSupabase} from './client.js';
import {PRIZES} from '../core/wheel.js';
const fail=code=>Object.assign(new Error(code),{code});
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const key=uid=>`arab-kingdom-supabase-wheel-v1:${uid}`;
export function createWheelService({getClient=getSupabase,storage=()=>localStorage,makeId=()=>crypto.randomUUID()}={}){
 const inFlight=new Set();
 async function user(){const c=await getClient(),{data,error}=await boundedRequest(c.auth.getUser());if(error)throw error;return data.user?.id||null;}
 function pending(uid){
  let raw;try{raw=storage().getItem(key(uid));}catch{throw fail('LOCAL_INTENT_UNREADABLE');}
  if(!raw)return null;
  try{const p=JSON.parse(raw);if(p.uid!==uid||!uuid(p.requestId)||typeof p.paid!=='boolean')throw Error();return p;}catch{throw fail('LOCAL_INTENT_UNREADABLE');}
 }
 async function state(uid){const c=await getClient(),{data,error}=await boundedRequest(c.rpc('ak_wheel_status'));if(error)throw error;if(data?.uid!==uid)throw fail('ACCOUNT_CHANGED');return data;}
 async function spin(uid,paid=false){
  if(inFlight.has(uid))throw fail('WHEEL_BUSY');inFlight.add(uid);
  try{
   if(await user()!==uid)throw fail('ACCOUNT_CHANGED');
   let intent=pending(uid);
   if(!intent){intent={uid,requestId:makeId(),paid:!!paid};if(!uuid(intent.requestId))throw fail('INVALID_REQUEST');try{storage().setItem(key(uid),JSON.stringify(intent));}catch{throw fail('LOCAL_SAVE_FAILED');}}
   // If a previous response was lost, retry its exact paid/free mode and ID, never buy a new spin.
   const c=await getClient(),{data,error}=await boundedRequest(c.rpc('ak_spin_wheel',{p_request_id:intent.requestId,p_paid:intent.paid}));
   if(error){if(['22023','42501','P0001'].includes(error.code)){try{storage().removeItem(key(uid));}catch{}}throw error;}
   if(data?.uid!==uid||data.requestId!==intent.requestId||data.paid!==intent.paid||!Number.isInteger(data.prizeIndex)||data.prize?.id!==PRIZES[data.prizeIndex]?.id)throw fail('ACK_UNCERTAIN');
   if(await user()!==uid)throw fail('ACCOUNT_CHANGED');
   try{storage().removeItem(key(uid));}catch{/* Reusing the receipt remains safe. */}
   return data;
  }finally{inFlight.delete(uid);}
 }
 return {user,pending,state,spin};
}
export const supabaseWheel=createWheelService();
export function wheelMessage(error,en=false){
 const messages={
  'Free spin not ready':['اللفة المجانية لم تجهز بعد.','Free spin is not ready yet.'],
  'Insufficient funds':['جواهر حساب Supabase غير كافية.','Not enough Supabase gems.'],
  'Please wait before another spin':['انتظر لحظتين قبل لفة جديدة.','Wait a moment before another spin.'],
  ACCOUNT_CHANGED:['تغيّر الحساب؛ أغلق العجلة وافتحها مجددًا.','Account changed; reopen the wheel.'],
  LOCAL_SAVE_FAILED:['تعذر حفظ رقم الطلب؛ لم تُرسل لفة جديدة.','Could not save the request; no new spin sent.'],
  LOCAL_INTENT_UNREADABLE:['تعذر قراءة طلب العجلة؛ لا تمسح بيانات التطبيق.','Cannot read the wheel request; do not clear app data.'],
 };
 const m=messages[error?.code]||messages[error?.message];if(m)return m[en?1:0];
 return en?'Could not confirm the spin. Reopen and retry the same pending request; do not clear app data.':'تعذر تأكيد اللفة. افتح العجلة وأعد تأكيد الطلب نفسه؛ لا تمسح بيانات التطبيق.';
}
