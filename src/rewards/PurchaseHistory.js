import {getSupabase} from '../../js/supabase/client.js';
import {boundedRequest} from '../../js/supabase/request.js';
import {el,btn,modal} from '../../js/ui/dom.js';
import {db} from '../../js/ui/store.js';
import {CHEST_PROFILES,productProfile} from '../chest/profiles.js';
// Read existing owner-only receipts. No purchase/grant call on this path.
export function openPurchaseHistory(owner){
 const en=db.settings.lang==='en',txt=(ar,b)=>en?b:ar,body=el('div'),m=modal(txt('سجل صناديقي','My chest history'),body);
 let dead=false,sub=null;
 const observer=new MutationObserver(()=>{if(!m.root.isConnected){dead=true;sub?.unsubscribe();observer.disconnect();}});observer.observe(m.root.parentNode,{childList:true});
 async function load(){
  body.replaceChildren(el('p',{},txt('جارٍ قراءة الإيصالات…','Loading receipts…')));
  try{
   const c=await getSupabase(),before=await boundedRequest(c.auth.getSession());if(before.error||before.data.session?.user.id!==owner)throw Error('ACCOUNT_CHANGED');
   const r=await boundedRequest(c.from('ak_purchase_receipts').select('uid,request_id,item_id,currency,cost,rewards,created_at').eq('uid',owner).like('item_id','chest:%').order('created_at',{ascending:false}).limit(20));if(r.error)throw r.error;
   const after=await boundedRequest(c.auth.getSession());if(dead)return;if(after.error||after.data.session?.user.id!==owner){m.close();return;}
   if(!Array.isArray(r.data)||r.data.some(x=>x.uid!==owner))throw Error('INVALID_HISTORY');
   body.replaceChildren(el('p',{class:'note'},txt('آخر 20 إيصالًا على السيرفر. إعادة العرض لا تمنح المكافأة مرتين.','Latest 20 server receipts. Replaying does not grant rewards again.')));
   if(!r.data.length)body.append(el('p',{},txt('لا صناديق مشتراة بعد.','No chest purchases yet.')));
   for(const row of r.data){const profile=CHEST_PROFILES[productProfile(row.item_id)];body.append(el('article',{class:'card'},el('b',{},profile.name[en?1:0]),el('p',{class:'note'},`${row.cost} ${row.currency} · ${new Date(row.created_at).toLocaleString(en?'en':'ar')}`),btn(txt('إعادة عرض المكافأة','Replay reward'),async()=>{
    if(dead)return;const auth=await boundedRequest(c.auth.getSession());if(auth.error||auth.data.session?.user.id!==owner){m.close();return;}
    try{await (await import('../chest/ChestManager.js')).openAcknowledgedReward({owner,requestId:row.request_id,source:'chest',itemId:row.item_id,receipt:{requestId:row.request_id,itemId:row.item_id,rewards:row.rewards,duplicate:true}});}catch{if(!dead)body.prepend(el('p',{role:'alert'},txt('تعذّر العرض؛ الإيصال محفوظ.','Display unavailable; receipt remains saved.')));}
   },'blue small')));}
   if(!sub){sub=c.auth.onAuthStateChange((_event,s)=>{if(s?.user.id!==owner)m.close();}).data.subscription;if(dead)sub.unsubscribe();}
  }catch{if(!dead)body.replaceChildren(el('p',{role:'alert'},txt('تعذر قراءة سجل الحساب.','Unable to read account history.')),btn(txt('إعادة المحاولة','Retry'),load,'blue'));}
 }
 load();return m;
}
