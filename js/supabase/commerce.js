import {boundedRequest} from './request.js';
import {getSupabase} from './client.js';
import {purchaseIntent,readPurchaseIntent,acknowledgedPurchase} from '../core/purchase-intent.js';
const key=uid=>`arab-kingdom-purchase-pending-v1:${uid}`;
const error=code=>Object.assign(new Error(code),{code});
// Dependencies are injectable for isolated tests; the exported live service uses only the real SDK.
export function createCommerceService({getClient=getSupabase,storage=()=>localStorage,makeId=()=>crypto.randomUUID()}={}){
 const inFlight=new Set();
function pendingPurchase(uid){
 try{return readPurchaseIntent(JSON.parse(storage().getItem(key(uid))),uid);}catch{throw error('LOCAL_INTENT_UNREADABLE');}
}
async function shopState(uid){
 const c=await getClient(),{data,error:failure}=await boundedRequest(c.rpc('ak_shop_state'));if(failure)throw failure;
 if(data?.uid!==uid)throw error('ACCOUNT_CHANGED');return data;
}
async function shopCatalog(){
 const c=await getClient(),{data,error:failure}=await c.from('ak_shop_catalog').select('id,currency,cost,rewards').eq('active',true).order('cost');
 if(failure)throw failure;return data;
}
async function purchase(uid,itemId){
 if(inFlight.has(uid))throw error('PURCHASE_BUSY');inFlight.add(uid);
 try{
  const c=await getClient(),{data:identity,error:authError}=await boundedRequest(c.auth.getUser());
  if(authError)throw authError;if(identity.user?.id!==uid)throw error('ACCOUNT_CHANGED');
  let intent=pendingPurchase(uid);
  if(intent&&intent.itemId!==itemId)throw error('PURCHASE_PENDING');
  if(!intent){
   intent=purchaseIntent(uid,itemId,makeId());
   try{storage().setItem(key(uid),JSON.stringify(intent));}catch{throw error('LOCAL_SAVE_FAILED');}
  }
  const {data,error:failure}=await boundedRequest(c.rpc('ak_purchase',{p_request_id:intent.requestId,p_item_id:intent.itemId}));
  if(failure){
   // These SQL errors roll back the entire transaction. Transport failures remain pending.
   if(['22023','P0001','42501'].includes(failure.code)){
    try{storage().removeItem(key(uid));}catch{/* Retaining the same ID is safe. */}
   }
   throw failure;
  }
  if(!acknowledgedPurchase(intent,data))throw error('ACK_UNCERTAIN');
  const current=await boundedRequest(c.auth.getUser());if(current.error)throw current.error;if(current.data.user?.id!==uid)throw error('ACCOUNT_CHANGED');
  try{storage().removeItem(key(uid));}catch{/* A future retry receives duplicate=true. */}
  return data;
 }finally{inFlight.delete(uid);}
}
 return {pendingPurchase,shopState,shopCatalog,purchase};
}
const live=createCommerceService();
export const {pendingPurchase,shopState,shopCatalog,purchase}=live;
export function commerceMessage(failure,en=false){
 if(failure?.code==='P0001'&&failure.message==='Insufficient funds')return en?'Not enough currency.':'الرصيد غير كافٍ.';
 if(failure?.code==='P0001'&&failure.message==='Please wait before another purchase')return en?'Wait a moment before another purchase.':'انتظر قليلًا قبل شراء آخر.';
 if(failure?.code==='PURCHASE_PENDING')return en?'Resolve the pending purchase first.':'أكمل تأكيد الطلب المعلق أولًا.';
 if(failure?.code==='ACCOUNT_CHANGED')return en?'Account changed. Close and reopen the shop.':'تغيّر الحساب؛ أغلق المتجر وافتحه مجددًا.';
 if(['LOCAL_SAVE_FAILED','LOCAL_INTENT_UNREADABLE'].includes(failure?.code))return en?'Local purchase record unavailable; no new request was sent.':'تعذر حفظ أو قراءة سجل الشراء المحلي؛ لم يُرسل طلب جديد.';
 return en?'Could not confirm. Refresh and retry the pending request with the same ID; do not clear app data.':'تعذر تأكيد النتيجة. حدّث الحالة وأعد تأكيد الطلب المعلق؛ لا تمسح بيانات التطبيق.';
}
