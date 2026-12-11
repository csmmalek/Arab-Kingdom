import {GEM_PACKS,COIN_PACKS,CHESTS,usd,packDiscount,makeOrderDraft,buyLocal} from '../core/commerce.js';
import {el,img,btn,modal,toast} from './dom.js';
import {me,db,save} from './store.js';
import {sound} from './sound.js';
const en=()=>db.settings.lang==='en';
const text=(ar,eng)=>en()?eng:ar;
export function orderForm(pack){
 const phone=el('input',{class:'field',type:'tel',dir:'ltr',autocomplete:'tel',placeholder:'+967…','aria-label':text('رقم الهاتف مع مفتاح الدولة','Phone with country code'),maxlength:24});
 const consent=el('input',{type:'checkbox'});
 const status=el('p',{class:'note',role:'status'});
 const m=modal(text('طلب شحن جواهر','Gem top-up request'),[
  img(`shop/${pack.art}.png`,'hero'),el('h3',{},`${pack.gems.toLocaleString('en-US')} 💎 · ${usd(pack.cents)}`),phone,
  el('label',{},consent,text(' أوافق على حفظ رقم الهاتف محليًا لهذا الطلب والتواصل بشأنه.',' I consent to saving this phone locally for this request and contact about it.')),
  el('p',{class:'note'},text('خدمة المعاملات غير مفعّلة. يمكنك حفظ مسودة على هذا الجهاز فقط؛ لن يصل طلب للمطور ولن تُضاف جواهر. لا تدفع أي مبلغ الآن.','Transactions are not connected. Save a draft on this device only; no request is delivered and no gems are credited. Do not pay now.')),
  btn(text('حفظ مسودة — لم تُرسل','Save draft — not sent'),()=>{
   if(!m.root.isConnected)return;
   if(!consent.checked)return toast(text('الموافقة مطلوبة','Consent required'));
   try{
    const draft=makeOrderDraft(pack.id,phone.value,me().id,crypto.randomUUID());
    db.topupDrafts??=[];if(db.topupDrafts.length>=30)return toast(text('احذف مسودة قديمة أولًا','Delete an old draft first'));
    db.topupDrafts.push(draft);save();m.close();toast(text('حُفظت مسودة محلية فقط — لم تُرسل','Local draft saved — not sent'));
   }catch{status.textContent=text('أدخل رقمًا صحيحًا يبدأ بمفتاح الدولة مثل +967','Enter a valid international number starting with +');}
  },'gold'),status]);
}
export function localPurchase(item,refresh){
 const p=me();let used=false;
 const rewards=Object.entries(item.rewards).map(([k,v])=>`${v} ${k}`).join(' · ');
 const m=modal(text('تأكيد الشراء','Confirm purchase'),[el('p',{},rewards),el('p',{},`${item.cost} ${item.currency==='gems'?'💎':'🪙'}`),btn(text('شراء','Buy'),()=>{
  if(used||!m.root.isConnected)return;
  const result=buyLocal(p,item);if(result!=='ok')return toast(text(result==='funds'?'الرصيد غير كافٍ':'رصيد غير صالح',result==='funds'?'Not enough currency':'Invalid balance'));
  used=true;save();m.close();sound.play('reward');refresh();
 },'gold')]);
}
export function gemCards(){return GEM_PACKS.map(pack=>el('div',{class:'card royal-product'},img(`shop/${pack.art}.png`,'shop-art'),el('strong',{},`${pack.gems.toLocaleString('en-US')} 💎`),el('small',{},packDiscount(pack)?text(`خصم ${packDiscount(pack)}٪` ,`${packDiscount(pack)}% off`):text('الباقة الأساسية','Base pack')),btn(usd(pack.cents),()=>orderForm(pack),'gold small')));}
export function coinCards(refresh){return COIN_PACKS.map(pack=>el('div',{class:'card royal-product'},img(`shop/${pack.art}.png`,'shop-art'),el('strong',{},`${pack.coins.toLocaleString('en-US')} 🪙`),btn(`${pack.gems} 💎`,()=>localPurchase({currency:'gems',cost:pack.gems,rewards:{coins:pack.coins}},refresh),'gold small')));}
export function chestCards(refresh){return CHESTS.map(c=>el('div',{class:'card royal-product'},img(`shop/${c.art}.png`,'shop-art'),el('strong',{},en()?c.en:c.name),el('small',{},Object.entries(c.rewards).map(([k,v])=>`${v} ${k}`).join(' · ')),btn(`${c.cost} ${c.currency==='gems'?'💎':'🪙'}`,()=>localPurchase(c,refresh),'gold small')));}
export function openGems(){modal(text('شحن الجواهر','Gem top-ups'),el('div',{class:'royal-products'},gemCards()));}
export function openCoins(refresh){modal(text('كوينز مقابل جواهر','Coins for gems'),el('div',{class:'royal-products'},coinCards(refresh)));}
export function drafts(){return (db.topupDrafts||[]).map(d=>el('div',{class:'card'},el('p',{},`${d.gems} 💎 · ${usd(d.cents)} · ${d.phone}`),el('small',{},text('مسودة محلية — لم تُرسل','Local draft — not sent')),btn(text('حذف','Delete'),()=>{db.topupDrafts=db.topupDrafts.filter(x=>x.id!==d.id);save();location.reload();},'blue small')));}
