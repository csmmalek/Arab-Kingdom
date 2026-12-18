import {collection,cardPath,loadCardArt} from '../supabase/collection.js';
import {getSupabase,supabaseMessage} from '../supabase/client.js';
import {commerceMessage} from '../supabase/commerce.js';
import {el,btn,modal,replaceContent} from './dom.js';
import {db} from './store.js';
import {sound} from './sound.js';
const t=(ar,en)=>db.settings.lang==='en'?en:ar;
export const openCollection=()=>open('album');
export const openCloudSeason=()=>open('season');
function open(initial){
 const body=el('div',{class:'collection-panel'}),m=modal(t('البطاقات والموسم','Cards and season'),body);let uid='',tab=initial,busy=false,epoch=0;
 const valid=()=>m.root.isConnected;
 const connection=()=>{if(valid())draw();};
 window.addEventListener('offline',connection);window.addEventListener('online',connection);
 const observer=new MutationObserver(()=>{if(!valid()){epoch++;observer.disconnect();window.removeEventListener('offline',connection);window.removeEventListener('online',connection);}});observer.observe(m.root.parentNode,{childList:true});
 const status=el('p',{class:'note',role:'status'});
 const cardArt=n=>el('img',{src:cardPath(n),alt:`${t('بطاقة','Card')} ${n}`,class:'album-art',loading:'lazy'});
 async function request(op,data){if(busy||!valid())return;busy=true;body.querySelectorAll('button').forEach(b=>b.disabled=true);try{const requestOwner=uid;const r=await collection.run(requestOwner,op,data);if(!valid())return;sound.play('reward');await draw();if(!valid()||uid!==requestOwner)return;if(r.cards){try{await (await import('../../src/chest/ChestManager.js')).openAcknowledgedReward({owner:requestOwner,requestId:r.requestId,source:'cards',receipt:r});}catch{if(valid()&&uid===requestOwner)status.textContent=t('البطاقات محفوظة؛ يمكنك عرضها من الألبوم.','Cards saved; view them in your album.');}}else status.textContent=t('تم حفظ المكافأة على السيرفر','Reward saved on the server');}catch(e){if(valid()){await draw();status.textContent=commerceMessage(e,db.settings.lang==='en');}}finally{busy=false;if(valid())body.querySelectorAll('button').forEach(b=>{if(!b.hasAttribute('data-locked'))b.disabled=false;});}}
 const locked=(label,fn,yes)=>btn(label,fn,'gold small',yes?{disabled:true,'data-locked':true}:{});
 const confirm=(title,op,data)=>{const c=modal(title,[el('p',{class:'note'},t('سيُخصم السعر المعروض من رصيد حسابك السحابي.','The displayed cost is deducted from your cloud account.')),btn(t('تأكيد','Confirm'),()=>{c.close();request(op,data);},'gold'),btn(t('إلغاء','Cancel'),()=>c.close(),'blue')]);};
 async function draw(){
  const ticket=++epoch;
  if(navigator.onLine===false){replaceContent(body,el('p',{role:'status'},t('البطاقات والموسم يحتاجان اتصالًا لتأكيد ملكية الحساب والمكافآت. يمكنك متابعة رحلة المملكة محليًا.','Cards and season need a connection to verify ownership and rewards. Your local kingdom journey is still available.')),btn(t('إعادة المحاولة','Retry'),draw,'blue'));return;}
  replaceContent(body,el('p',{},t('جارٍ تحميل جميع البطاقات والتحقق من الحساب…','Loading all card art and checking account…')));
  try{
   const c=await getSupabase(),auth=await c.auth.getSession();if(!valid()||ticket!==epoch)return;if(auth.error)throw auth.error;
   uid=auth.data.session?.user.id||'';if(!uid){replaceContent(body,el('p',{},t('سجّل الدخول لحفظ البطاقات والمكافآت في حسابك.','Sign in to save cards and rewards to your account.')),btn(t('تسجيل الدخول','Sign in'),async()=>{m.close();(await import('./account.js')).openAccount();},'gold'));return;}
   await loadCardArt();const s=await collection.state(uid);if(!valid()||ticket!==epoch)return;
   const pending=collection.pending(uid);
   replaceContent(body,el('div',{class:'social-actions'},...['album','packs','season','cosmetics'].map(k=>btn(({album:t('الألبوم','Album'),packs:t('الحزم','Packs'),season:t('الموسم','Season'),cosmetics:t('الزينة','Cosmetics')})[k],()=>{tab=k;draw();},k===tab?'gold small':'blue small'))),el('p',{class:'collection-balance'},`💎 ${s.wallet.gems} · ★ ${s.dust} · 🪙 ${s.wallet.coins}`),status);
   if(pending){body.append(el('p',{class:'note'},t('طلب سابق ينتظر تأكيد السيرفر. أكّده أولاً دون خصم مكرر.','A previous request awaits confirmation. Retry it first without another charge.')),btn(t('تأكيد الطلب السابق','Confirm previous request'),()=>request(pending.op,pending.data),'gold'));return;}
   if(tab==='album'){
    body.append(el('p',{class:'note'},`${Object.keys(s.cards).length}/72 · ${t('12 مجموعة، 6 بطاقات لكل مجموعة. إكمال المجموعة: 500 عملة و20 جوهرة. التكرارات تمنح نجوم بطاقات.','12 sets of six. Complete a set: 500 coins and 20 gems. Duplicates grant card stars.')}`));
    for(let set=1;set<=12;set++){const ids=Array.from({length:6},(_,i)=>(set-1)*6+i+1),done=ids.every(n=>s.cards[n]),claimed=s.sets.includes(set);body.append(el('details',{class:'album-set',open:set===1},el('summary',{},`${t('المجموعة','Set')} ${set} · ${ids.filter(n=>s.cards[n]).length}/6`),el('div',{class:'album-grid'},...ids.map(n=>el('button',{class:`album-card ${s.cards[n]?'owned':'locked'}`,type:'button','aria-label':`${t('بطاقة','Card')} ${n}`,onclick:()=>modal(`${t('بطاقة','Card')} ${n}`,[cardArt(n),el('p',{},s.cards[n]?`×${s.cards[n]}`:t('غير مملوكة','Not owned'))])},cardArt(n),el('small',{},s.cards[n]?`×${s.cards[n]}`:'🔒')))),locked(claimed?t('تم جمع المكافأة','Claimed'):t('جمع مكافأة المجموعة','Claim set reward'),()=>request('set',{set}),!done||claimed)));}
   }else if(tab==='packs'){
    for(const [kind,label,cost,odds] of [['silver',t('فضية','Silver'),20,'80% / 18% / 2%'],['gold',t('ذهبية','Gold'),40,'60% / 30% / 10%'],['royal',t('ملكية','Royal'),80,'40% / 35% / 25%']])body.append(el('article',{class:`community-card pack-${kind}`},el('h3',{},`🎴 ${label}`),el('p',{class:'note'},`${t('عادية / نادرة / ملحمية','Common / rare / epic')} · ${odds}`),...['gems','dust'].map(currency=>el('div',{class:'social-actions'},...[1,5].map(quantity=>locked(`${quantity} 🎴 · ${cost*quantity} ${currency==='gems'?'💎':'★'}`,()=>confirm(`${label} · ${cost*quantity} ${currency==='gems'?'💎':'★'}`,'pack',{kind,currency,quantity}),Number(currency==='gems'?s.wallet.gems:s.dust)<cost*quantity))))));
    body.append(el('p',{class:'note'},t('نجوم البطاقات مستقلة عن نجوم البناء والترتيب. الفيديو المكافئ غير متاح حتى ربط مزوّد إعلانات حقيقي.','Card stars are separate from building/ranking stars. Rewarded video requires a real ad provider and is not available.')));
   }else if(tab==='season'){
    body.append(el('h3',{},`${s.season} · ${s.points}/5000`),el('progress',{max:5000,value:Math.min(s.points,5000),'aria-label':t('تقدم الموسم','Season progress')}),el('p',{class:'note'},t('50 مستوى مجانيًا. أول فوز موثّق بكل مرحلة يمنح 20 + 10 لكل نجمة. كل 100 نقطة مستوى. المكافآت محفوظة على السيرفر ولا تتكرر.','50 free tiers. First verified victory per level grants 20 plus 10 per star. 100 points per tier. Server-saved rewards cannot be claimed twice.')),
    el('div',{class:'cloud-season-tiers'},...Array.from({length:50},(_,i)=>{const tier=i+1,claimed=s.tiers.includes(tier);return el('article',{class:'community-card'},el('b',{},`${tier} · ${tier*100} ${t('نقطة','points')}`),el('span',{},`100 🪙${tier%5===0?' + 5 💎':''}${tier%10===0?' + 🔨':''}${tier===50?' + 👑':''}`),locked(claimed?'✓':t('جمع','Claim'),()=>request('tier',{tier}),claimed||s.points<tier*100));})));
   }else{
    body.append(el('p',{class:'note'},t('أكمل جميع المجموعات لتاج الألبوم، أو الموسم للإطار الملكي. الزينة لا تمنح قوة لعب.','Complete all sets for the album crown, or the season for a royal frame. Cosmetics never grant gameplay power.')));
    body.append(locked(t('بدون زينة','No cosmetic'),()=>request('equip',{cosmetic:''}),s.equipped===''));
    for(const cosmetic of s.cosmetics)body.append(locked(`${cosmetic==='season_royal'?'👑':'💠'} ${cosmetic==='season_royal'?t('ملكي الموسم','Season royal'):t('تاج الألبوم','Album crown')}${s.equipped===cosmetic?' ✓':''}`,()=>request('equip',{cosmetic}),s.equipped===cosmetic));
   }
  }catch(e){if(e.message==='RESOURCES_REQUIRED'&&valid()&&ticket===epoch){replaceContent(body,el('p',{},t('نزّل موارد البطاقات أولاً من الإعدادات ← إدارة الموارد.','Download cards in Settings → Resource manager first.')),btn(t('إدارة الموارد','Resource manager'),async()=>{(await import('./resources.js')).openResources();},'gold'),btn(t('إعادة المحاولة','Retry'),draw,'blue'));return;}if(valid()&&ticket===epoch)replaceContent(body,el('p',{role:'alert'},supabaseMessage(e,db.settings.lang==='en')),btn(t('إعادة المحاولة','Retry'),draw,'blue'));}
 }
 draw();return m;
}
