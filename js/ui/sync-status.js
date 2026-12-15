import {outbox} from '../cloud/outbox.js';
import {getCloudState,refreshProfile} from '../cloud/client.js';
import {db} from './store.js';
import {el,btn,modal,replaceContent} from './dom.js';
export function openSyncStatus(){
 const uid=getCloudState().user?.uid,en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar,body=el('div',{class:'daily-journey'}),m=modal(txt('حالة المزامنة','Synchronization status'),body);let busy=false;
 function draw(){
  if(!m.root.isConnected)return;if(getCloudState().user?.uid!==uid)return m.close();
  let items;try{items=uid?outbox.read(uid):[];}catch{replaceContent(body,el('p',{role:'alert'},txt('تعذر قراءة الطابور المحلي. لا تمسح بيانات اللعبة.','Could not read the local queue. Do not clear game data.')));return;}
  replaceContent(body,el('p',{class:'note'},txt('التقدم المحلي محفوظ على هذا الجهاز. تُرسل الطلبات المدرجة تلقائيًا عند رجوع الاتصال والحساب مفتوح. هذه ليست مزامنة كاملة: نسخة الرحلة تشمل نجوم البناء والمرافقين والسجل، ولا تُرسل أرصدة محلية كسيرفر موثوق.','Local progress is saved on this device. Listed requests retry automatically when connected and signed in. This is not full synchronization: journey backups include building stars, companions and journal; local balances are never trusted as a server wallet.')),
   el('p',{role:'status'},!uid?txt('اللعب المحلي متاح دون حساب.','Local play is available without an account.'):getCloudState().refreshing?txt('جارٍ تحديث الحساب…','Refreshing account…'):getCloudState().connectionError?txt('تعذر تحديث الحساب؛ الأرقام المعروضة آخر نسخة مؤكدة، وستتم إعادة الاتصال تلقائيًا.','Account refresh failed; displayed values are the last confirmed snapshot. Reconnection retries automatically.'):txt('تم جلب آخر حالة للحساب من السيرفر.','Latest account snapshot retrieved from the server.')),
   el('p',{},navigator.onLine===false?txt('غير متصل','Offline'):txt('الشبكة متاحة؛ استجابة السيرفر قد تتعذر.','Network available; server may still be unreachable.')),
   !uid?el('p',{},txt('سجّل الدخول أولًا.','Sign in first.')):null,
   el('p',{},txt(`${items.filter(i=>i.status==='pending').length} معلّق · ${items.filter(i=>i.status==='confirmed').length} مؤكّد · ${items.filter(i=>i.status==='rejected').length} غير مقبول`,`${items.filter(i=>i.status==='pending').length} pending · ${items.filter(i=>i.status==='confirmed').length} confirmed · ${items.filter(i=>i.status==='rejected').length} rejected`)),
   ...items.slice(-20).reverse().map(i=>el('article',{class:'card'},el('strong',{},i.kind==='daily'?txt('طلب هدية يومية','Daily gift request'):txt(`نتيجة المرحلة ${i.payload.level??i.payload.replay?.level??'—'}`,`Level ${i.payload.level??i.payload.replay?.level??'—'} result`)),el('p',{class:'note'},i.status==='confirmed'?txt('أكّده السيرفر. الرصيد من سجل الحساب المباشر.','Server confirmed; balance comes from the live account.'):i.status==='rejected'?txt('رُفض أو انتهت صلاحيته؛ تقدمك المحلي لم يُحذف.','Rejected/expired; local progress was not deleted.'):txt('محفوظ محليًا؛ بلا مكافأة حتى تأكيد السيرفر.','Saved locally; no reward before server confirmation.')))),
   btn(txt('محاولة المزامنة الآن','Try synchronization now'),async()=>{if(busy||!uid)return;busy=true;try{await outbox.flush();await refreshProfile();}catch{}finally{busy=false;draw();}},'blue',{disabled:busy||!uid}));
 }
 const changed=()=>draw();document.addEventListener('outbox:changed',changed);document.addEventListener('supabase:connection',changed);document.addEventListener('supabase:auth',changed);
 const observer=new MutationObserver(()=>{if(!m.root.isConnected){document.removeEventListener('outbox:changed',changed);document.removeEventListener('supabase:connection',changed);document.removeEventListener('supabase:auth',changed);observer.disconnect();}});observer.observe(m.root.parentNode,{childList:true});draw();return m;
}
