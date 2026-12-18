import {VAULT_TIERS} from '../../js/core/chest-vault.js';
import {el,btn,modal} from '../../js/ui/dom.js';
import {db} from '../../js/ui/store.js';
import {getSupabase} from '../../js/supabase/client.js';
import {cardPath} from '../../js/supabase/collection.js';
import {presentationFromReceipt,RewardManager} from '../rewards/RewardManager.js';
import {ChestAnimationController} from './ChestAnimationController.js';
import {AudioManager} from '../audio/AudioManager.js';
import {RARITIES,productProfile} from './profiles.js';
const text=(ar,en)=>db.settings.lang==='en'?en:ar;
let active=null;
const names={coins:['عملات','Coins'],gems:['جواهر','Gems'],hammer:['مطرقة','Hammer'],arrow:['سهم','Arrow'],cannon:['مدفع','Cannon'],shuffle:['خلط','Shuffle'],card:['بطاقة','Card']};
export async function openAcknowledgedReward(input){
 const descriptor=presentationFromReceipt(input);if(active)throw Error('OPENING_BUSY');
 const client=await getSupabase(),auth=await client.auth.getSession();if(auth.error||auth.data.session?.user.id!==descriptor.owner)throw Error('ACCOUNT_CHANGED');
 if(active)throw Error('OPENING_BUSY');
 const token={};active=token;
 return new Promise(resolve=>{
  const manager=new RewardManager(descriptor.owner);manager.begin(descriptor);
  let dead=false,scene=null,ready=false,index=0,sub=null,loadTicket=0,observer=null;
  const audio=new AudioManager({cards:input.source==='cards'}),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches||db.settings.anim!=='full'&&db.settings.anim!=='on'&&db.settings.anim!=='normal',low=db.settings.quality==='low'||db.settings.power;
  const title=el('h2',{},input.source==='cards'?text('حزمة المملكة','Kingdom pack'):text('كنوز المملكة','Kingdom treasures'));
  const status=el('p',{class:'opening-status',role:'status','aria-live':'polite'},text('جارٍ تجهيز المشهد…','Preparing scene…'));
  const viewport=el('div',{class:'opening-viewport'}),rewards=el('div',{class:'opening-rewards',hidden:true});
  const count=el('span',{class:'opening-count'});
  const next=btn(text('افتح','Open'),()=>{
   if(!ready||dead)return;
   if(controller.state==='IDLE'){audio.preload();controller.activate();return;}
   if(['REWARD_REVEAL','CELEBRATION'].includes(controller.state)){
    if(index+1<descriptor.rewards.length){index++;showReward();audio.event('REWARD_REVEAL');}
    else{controller.claim();m.close();}
   }
  },'gold opening-primary',{disabled:true});
  const skip=btn(text('تخطي الحركة','Skip animation'),()=>{if(!ready)return;if(controller.state==='IDLE')controller.activate();controller.skip();},'blue small');skip.hidden=true;
  const content=el('div',{class:'opening-content'},title,el('p',{class:'opening-saved'},text('✓ المكافآت محفوظة بالفعل في حسابك','✓ Rewards already saved to your account')),viewport,status,rewards,el('div',{class:'opening-actions'},count,next,skip));
  const cleanup=()=>{if(dead)return;dead=true;loadTicket++;controller.dispose();audio.dispose();scene?.dispose();scene=null;observer?.disconnect();document.removeEventListener('visibilitychange',visibility);sub?.unsubscribe();manager.dispose();if(active===token)active=null;resolve();};
  const m=modal(text('فتح المكافأة','Reward opening'),content,{onClose:cleanup});m.root.classList.add('opening-overlay');
  const visibility=()=>{if(document.hidden){controller.pause();audio.stop();}else controller.resume();};
  const controller=new ChestAnimationController({reducedMotion:reduced,onState:state=>{
   if(dead)return;content.dataset.state=state;audio.event(state,{power:scene?.tier.power||1});
   if(state==='ACTIVATION')status.textContent=text('كنز يستحق الانتظار…','A treasure worth the wait…');
   if(state==='REWARD_REVEAL'||state==='CELEBRATION'){showReward();skip.hidden=true;status.textContent=text('اكتشاف ملكي','A royal discovery');}
  }});
  function showReward(){
   if(dead)return;const r=descriptor.rewards[index],en=db.settings.lang==='en';
   rewards.hidden=false;rewards.replaceChildren();
   if(r.kind==='card')rewards.append(el('img',{src:cardPath(r.card),class:'opening-card-art',alt:`${text('بطاقة','Card')} ${r.card}`}));
   rewards.append(el('b',{},r.kind==='card'?`${text('بطاقة','Card')} ${r.card} · ${RARITIES[r.rarity].label[en?1:0]}`:`${r.amount.toLocaleString()} ${names[r.kind][en?1:0]}`));
   count.textContent=`${index+1} / ${descriptor.rewards.length}`;
   next.textContent=index+1<descriptor.rewards.length?text('التالي','Next'):text('إلى المخزون','Continue');
   next.disabled=false;
   if(scene){if(r.kind==='card')scene.setCard(cardPath(r.card),r.rarity).catch(()=>{status.textContent=text('المكافأة محفوظة؛ تعذّر عرض القوام ثلاثي الأبعاد','Reward saved; 3D texture unavailable');});else scene.setReward(r.kind);}
  }
  function fallback(){
   scene?.dispose();scene=null;viewport.hidden=true;ready=true;next.disabled=false;controller.activate();controller.skip();showReward();status.textContent=text('المكافأة محفوظة — عرض مبسّط لعدم توفر المشهد ثلاثي الأبعاد','Reward saved — accessible view because the 3D scene is unavailable');
  }
  document.addEventListener('visibilitychange',visibility);
  observer=new MutationObserver(()=>{if(!m.root.isConnected)cleanup();});observer.observe(m.root.parentNode,{childList:true});
  const subscription=client.auth.onAuthStateChange((_event,session)=>{if(session?.user.id!==descriptor.owner)m.close();});sub=subscription.data.subscription;if(dead)sub.unsubscribe();
  const ticket=++loadTicket;
  import('./OpeningScene.js').then(async({OpeningScene})=>{
   if(dead)return;
   const rarity=input.source==='cards'?descriptor.rewards.reduce((best,r)=>Object.keys(RARITIES).indexOf(r.rarity)>Object.keys(RARITIES).indexOf(best)?r.rarity:best,'COMMON'):undefined;
   try{
    scene=new OpeningScene(viewport,{controller,profile:input.source==='vault'?VAULT_TIERS[input.receipt.tier-1].profile:productProfile(input.itemId),rarity,low,reduced,isPack:input.source==='cards',onFailure:fallback});await scene.load();
    if(dead||ticket!==loadTicket)return;
    const r=descriptor.rewards[0];if(r.kind==='card')await scene.setCard(cardPath(r.card),r.rarity);else scene.setReward(r.kind);
    if(dead)return;ready=true;next.disabled=false;status.textContent=text('اضغط لفتح كنزك','Tap to open your treasure');skip.hidden=false;
   }catch{if(!dead)fallback();}
  }).catch(()=>{if(!dead)fallback();});
 });
}
