import {community,getCloudState} from '../cloud/client.js';
import {normalizePhone,buildWhatsAppUrl} from '../cloud/validators.js';
import {GEM_PACKS,packDiscount} from '../core/commerce.js';
import {el,btn,modal,replaceContent} from './dom.js';
import {db} from './store.js';
import {cloudError} from '../cloud/errors.js';
export function openTopups(){
 const en=db.settings.lang==='en',t=(ar,english)=>en?english:ar,uid=getCloudState().user?.uid,body=el('div',{class:'community-panel'}),m=modal(t('شحن الجواهر','Gem top-ups'),body),key=`arab-kingdom-order-intent-v1:${uid}`;let busy=false;
 async function draw(){try{const [packs,orders,state]=await Promise.all([community('packs'),community('orders'),community('state')]);if(!m.root.isConnected)return;
  const phone=el('input',{class:'field',type:'tel',dir:'ltr',placeholder:'+967…','aria-label':t('رقم الهاتف','Phone number'),maxlength:24}),status=el('p',{role:'status',class:'note'});
  const order=async(packId)=>{if(busy)return;const number=normalizePhone(phone.value);if(!number){status.textContent=t('أدخل رقم هاتف صحيحًا مع مفتاح الدولة.','Enter a valid phone number with country code.');return;}busy=true;
   try{if(getCloudState().user?.uid!==uid)throw Error('ACCOUNT_CHANGED');let p=JSON.parse(localStorage.getItem(key));if(p&&(p.packId!==packId||p.phone!==number))throw Error('ORDER_PENDING');if(!p){p={id:crypto.randomUUID(),packId,phone:number};localStorage.setItem(key,JSON.stringify(p));}const r=await community('order',p);if(r.uid!==uid||r.id!==p.id)throw Error('ACK_UNCERTAIN');localStorage.removeItem(key);await draw();}catch(e){status.textContent=e.message==='ORDER_PENDING'?t('طلب سابق ينتظر التأكيد؛ استخدم نفس الحزمة ورقم الهاتف.','A previous order awaits confirmation; use the same pack and phone.'):cloudError(e,en?'en':'ar');}finally{busy=false;}};
  let pending;try{pending=JSON.parse(localStorage.getItem(key));}catch{}if(pending)phone.value=pending.phone||'';
  replaceContent(body,el('p',{class:'note'},t('طلبات دفع يدوي: لن تُضاف جواهر حتى يتحقق المشرف من وصول المبلغ ويعتمد الطلب. لا توجد عملية دفع آلية أو خصم من بطاقتك.','Manual payment requests: gems are credited only after an administrator verifies payment and approves. No automatic card charge.')),phone,status,
   ...packs.map(p=>{const known=GEM_PACKS.find(x=>x.id===p.id),discount=known?packDiscount({...known,gems:p.gems,cents:p.cents}):0;return el('article',{class:'community-card'},el('b',{},`${p.gems} 💎 · $${(p.cents/100).toFixed(2)}${discount?` · -${discount}%`:''}`),btn(t('إنشاء طلب شحن','Create top-up request'),()=>{const c=modal(t('تأكيد طلب الشحن؟','Confirm top-up request?'),[el('p',{},`${p.gems} 💎 · $${(p.cents/100).toFixed(2)}`),btn(t('تأكيد','Confirm'),()=>{c.close();order(p.id);},'gold')]);},'gold small'));}),
   el('h3',{},t('طلباتي','My orders')),...orders.map(o=>el('article',{class:'community-card'},el('strong',{},`${o.gems} 💎 · $${(o.cents/100).toFixed(2)}`),el('small',{},({pending:t('بانتظار مراجعة الدفع','Awaiting payment review'),approved:t('معتمد ومضاف للحساب','Approved and credited'),rejected:t('مرفوض','Rejected')})[o.status]),el('small',{dir:'ltr'},o.phone),state.config.whatsappPhone?el('a',{class:'btn blue small',href:buildWhatsAppUrl(state.config.whatsappPhone,{orderId:o.id,packId:o.pack,gems:o.gems,usd:o.cents/100,phone:o.phone}),target:'_blank',rel:'noopener noreferrer'},t('متابعة عبر واتساب','Follow up on WhatsApp')):el('small',{class:'note'},t('لم يُضبط رقم واتساب الدعم بعد.','Support WhatsApp has not been configured.')))));
 }catch(e){replaceContent(body,el('p',{role:'alert'},cloudError(e,en?'en':'ar')),btn(t('إعادة المحاولة','Retry'),draw,'blue'));}}
 draw();return m;
}
