import {replaceContent} from './dom.js';
import {openTopups} from './topups.js';
import {community,refreshProfile} from '../cloud/client.js';
import {shopState,shopCatalog,pendingPurchase,purchase,commerceMessage} from '../supabase/commerce.js';
import {getSupabase} from '../supabase/client.js';
import {COIN_PACKS,CHESTS} from '../core/commerce.js';
import {db} from './store.js';
import {el,img,btn,modal} from './dom.js';
import {sound} from './sound.js';
export function openSupabaseShop(uid){
 const en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar,body=el('div',{class:'supabase-shop'}),m=modal(txt('متجر الحساب','Account shop'),body);
 let busy=false,closed=false,epoch=0,category='coin',stopAuth=()=>{};
 const connection=()=>{if(!closed)draw();};window.addEventListener('offline',connection);window.addEventListener('online',connection);
 const observer=new MutationObserver(()=>{if(!m.root.isConnected){closed=true;epoch++;stopAuth();window.removeEventListener('offline',connection);window.removeEventListener('online',connection);observer.disconnect();}});observer.observe(m.root.parentNode,{childList:true});
 const current=async()=>{const c=await getSupabase(),{data}=await c.auth.getSession();return !closed&&m.root.isConnected&&data.session?.user.id===uid;};
 async function buy(itemId,status){
  if(busy)return;if(!await current()||busy)return;busy=true;body.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{const receipt=await purchase(uid,itemId);if(await current()){
    sound.play('reward');await draw();if(itemId.startsWith('chest:')&&await current()){try{await (await import('../../src/chest/ChestManager.js')).openAcknowledgedReward({owner:uid,requestId:receipt.requestId,source:'chest',itemId,receipt});}catch{if(await current())body.prepend(el('p',{class:'note',role:'status'},txt('المكافآت محفوظة؛ تعذر تشغيل مشهد الفتح.','Rewards saved; opening scene unavailable.')));}}const message=el('p',{class:'note',role:'status'},receipt.duplicate?txt('تم تأكيد الطلب السابق، دون خصم إضافي.','Previous purchase confirmed without another charge.'):txt('أكد السيرفر الشراء وحفظه.','Server confirmed and saved the purchase.'));body.prepend(message);
  }}catch(failure){if(!closed){await draw();body.prepend(el('p',{class:'note',role:'alert'},commerceMessage(failure,en)));}}
  finally{busy=false;if(!closed)body.querySelectorAll('button').forEach(b=>b.disabled=false);}
 }
 function product(item,wallet){
  const [kind,id]=item.id.split(':');let label,art;
  if(kind==='coin'){const pack=COIN_PACKS.find(p=>p.id===id);label=`${item.rewards.coins} ${txt('عملة','coins')}`;art=pack?`shop/${pack.art}.png`:'rewards/coin.svg';}
  else if(kind==='chest'){const chest=CHESTS.find(p=>p.id===id);label=chest?(en?chest.en:chest.name):id;art=`shop/${chest?.art||'gems-chest'}.png`;}
  else{label=({hammer:txt('مطرقة','Hammer'),arrow:txt('سهم','Arrow'),cannon:txt('مدفع','Cannon'),shuffle:txt('خلط','Shuffle')})[id]||id;art=`boosters/${id}`;}
  const status=el('p',{class:'note',role:'status'});
  return el('article',{class:'card supabase-product'},img(art,'shop-art',''),el('strong',{},label),
   el('small',{},Object.entries(item.rewards).map(([key,value])=>`${value} ${({coins:txt('عملة','coins'),gems:txt('جوهرة','gems'),hammer:txt('مطرقة','hammer'),arrow:txt('سهم','arrow'),cannon:txt('مدفع','cannon'),shuffle:txt('خلط','shuffle')})[key]||key}`).join(' · ')),
   btn(`${item.cost} ${item.currency==='gems'?'💎':'🪙'}`,()=>{
    if(busy)return;
    const confirmation=modal(txt('تأكيد الشراء','Confirm purchase'),[el('p',{},`${label} · ${item.cost} ${item.currency==='gems'?'💎':'🪙'}`),el('p',{class:'note'},txt('خصم حقيقي من حساب Supabase، وليس من عملات الرحلة المحلية.','A real deduction from your Supabase account, not local journey coins.')),
     btn(txt('تأكيد','Confirm'),()=>{confirmation.close();buy(item.id,status);},'gold')]);
   },'gold small',{disabled:wallet[item.currency]<item.cost}),status);
 }
 async function draw(){
  const ticket=++epoch;
  if(navigator.onLine===false){replaceContent(body,el('p',{role:'status'},txt('متجر الحساب والصناديق يحتاجان اتصالًا للتحقق من الأسعار والمخزون. لا شراء ولا خصم أثناء انقطاع الاتصال.','Account shop and chests need a connection to verify prices and inventory. No purchase or charge is made while offline.')),btn(txt('إعادة المحاولة','Retry'),draw,'blue'));return;}
  if(!await current()){if(!closed)replaceContent(body,el('p',{role:'alert'},txt('سجّل الدخول للحساب الجديد ثم افتح المتجر.','Sign in to your account, then open the shop.')));return;}
  try{
   const [state,catalog]=await Promise.all([shopState(uid),shopCatalog()]);if(closed||ticket!==epoch||!await current())return;
   const pending=pendingPurchase(uid),status=el('p',{class:'note',role:'status'});
   replaceContent(body,el('p',{class:'note'},txt('متجر Supabase الحقيقي · لا شحن مالي هنا. المخزون محفوظ على السيرفر؛ تُستخدم الأدوات داخل الجولات السحابية ويُتحقق منها على السيرفر. النسخ المحلية منفصلة عن الرصيد المدفوع.','Real Supabase shop · no cash top-ups here. Inventory is saved on the server; tools are used and verified in cloud rounds. Local backups are separate from paid balances.')),
    el('div',{class:'journal-stats'},el('div',{},el('b',{},String(state.wallet.coins)),el('small',{},txt('عملات','Coins'))),el('div',{},el('b',{},String(state.wallet.gems)),el('small',{},txt('جواهر','Gems')))),
    el('p',{class:'note'},`${txt('مخزوني','Inventory')}: 🔨 ${state.inventory.hammer} · ➶ ${state.inventory.arrow} · ◉ ${state.inventory.cannon} · ⇄ ${state.inventory.shuffle}`),
    btn(txt('شحن الجواهر','Gem top-ups'),openTopups,'gold'),btn(txt('الصندوق اليومي المجاني','Free daily chest'),async()=>{if(busy)return;busy=true;try{await community('daily');await refreshProfile().catch(()=>{});await draw();}catch(e){body.prepend(el('p',{role:'status',class:'note'},commerceMessage(e,en)));}finally{busy=false;}},'blue small'),
    btn(txt('خزنة صناديقي والمفاتيح','My chest vault and keys'),async()=>{(await import('./chest-vault.js')).openChestVault(uid);},'gold'),
    btn(txt('سجل الصناديق وإعادة العرض','Chest history and replay'),async()=>{(await import('../../src/rewards/PurchaseHistory.js')).openPurchaseHistory(uid);},'blue small'),
    btn(txt('تحديث حالة السيرفر','Refresh server state'),()=>{if(!busy)draw();},'blue small'),
    pending?el('div',{class:'card'},el('p',{},txt('طلب ينتظر التأكيد — قد يكون نُفّذ بالفعل.','A purchase awaits confirmation — it may already be complete.')),btn(txt('إعادة تأكيد نفس الطلب','Reconfirm the same request'),()=>buy(pending.itemId,status),'gold'),status):null,
    el('div',{class:'atlas-tabs'},...['coin','tool','chest'].map(c=>btn(({coin:txt('عملات','Coins'),tool:txt('أدوات','Tools'),chest:txt('صناديق','Chests')})[c],()=>{if(!busy){category=c;draw();}},'blue small'))),
    pending?null:el('div',{class:'supabase-products'},...catalog.filter(p=>p.id.startsWith(category+':')).map(item=>product(item,state.wallet))));
  }catch(failure){if(!closed&&ticket===epoch)replaceContent(body,el('p',{role:'alert'},commerceMessage(failure,en)),btn(txt('إعادة المحاولة','Retry'),draw,'blue'));}
 }
 getSupabase().then(c=>{
  if(closed)return;const {data}=c.auth.onAuthStateChange((_event,session)=>{if(session?.user.id!==uid)m.close();});
  stopAuth=()=>data.subscription.unsubscribe();if(closed)stopAuth();
 }).catch(()=>{});
 body.append(el('p',{},txt('جارٍ قراءة المتجر…','Loading shop…')));draw();return m;
}
