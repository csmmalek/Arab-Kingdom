import {el,btn,modal} from '../../js/ui/dom.js';
import {db} from '../../js/ui/store.js';
import {loadCardArt,cardPath} from '../../js/supabase/collection.js';
import {CHEST_PROFILES,RARITIES} from './profiles.js';
import {ChestAnimationController} from './ChestAnimationController.js';
import {AudioManager} from '../audio/AudioManager.js';
import {OpeningScene} from './OpeningScene.js';
export function openOpeningReview(){
 const en=db.settings.lang==='en',txt=(ar,enText)=>en?enText:ar,host=el('div',{class:'opening-viewport'}),status=el('p',{role:'status',class:'note'}),stats=el('p',{class:'note'});
 let scene=null,audio=null,controller=null,dead=false,generation=0,interval=0;
 const select=(entries)=>el('select',{},entries.map(([value,label])=>el('option',{value},label)));
 const profile=select(Object.entries(CHEST_PROFILES).map(([id,v])=>[id,v.name[en?1:0]])),rarity=select(Object.entries(RARITIES).map(([id,v])=>[id,v.label[en?1:0]])),kind=select([['chest',txt('صندوق','Chest')],['cards',txt('حزمة بطاقات','Card pack')]]);
 profile.setAttribute('aria-label',txt('نوع الصندوق','Chest type'));rarity.setAttribute('aria-label',txt('مؤثرات الندرة','Rarity effects'));kind.setAttribute('aria-label',txt('نوع العرض','Presentation type'));
 const body=el('div',{class:'opening-review'},el('p',{class:'note'},txt('معاينة فنية فقط — لا شراء ولا مكافآت أو تغيير في الرصيد. المستويات البصرية لا تغيّر ندرة بطاقات الألبوم.','Art review only — no purchases, rewards or balance changes. Visual tiers do not change album card rarity.')),el('div',{class:'opening-review-selects'},profile,rarity,kind),host,status,stats);
 const disposeScene=()=>{controller?.dispose();audio?.dispose();scene?.dispose();scene=null;};
 const close=()=>{if(dead)return;dead=true;generation++;disposeScene();clearInterval(interval);observer.disconnect();document.removeEventListener('visibilitychange',visibility);};
 const m=modal(txt('استوديو فتح الكنوز','Treasure opening studio'),body,{onClose:close});m.root.classList.add('opening-review-overlay');
 const observer=new MutationObserver(()=>{if(!m.root.isConnected)close();});observer.observe(m.root.parentNode,{childList:true});
 const visibility=()=>{if(document.hidden){controller?.pause();audio?.stop();}else controller?.resume();};document.addEventListener('visibilitychange',visibility);
 async function mount(){
  const ticket=++generation;disposeScene();host.replaceChildren();status.textContent=txt('جارٍ تحميل المجسم المتحرك…','Loading animated model…');
  audio=new AudioManager({cards:kind.value==='cards'});controller=new ChestAnimationController({reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches||db.settings.anim!=='full',onState:s=>{status.textContent=s;audio.event(s,{power:RARITIES[rarity.value].power});}});
  try{
   scene=new OpeningScene(host,{controller,profile:profile.value,rarity:rarity.value,isPack:kind.value==='cards',low:db.settings.quality==='low'||db.settings.power,reduced:db.settings.anim!=='full',onFailure:()=>{status.textContent=txt('فُقد سياق الرسوم؛ أعد تحميل المعاينة.','Graphics context lost; reload the preview.');disposeScene();}});
   const current=scene;await current.load();if(dead||ticket!==generation)return;
   if(kind.value==='cards'){await loadCardArt();if(dead||ticket!==generation)return;await current.setCard(cardPath(6));}else current.setReward('coins');
   if(!dead&&ticket===generation)status.textContent=txt('جاهز — افتح أو بدّل النوع.','Ready — open or change the profile.');
  }catch(e){if(!dead&&ticket===generation){disposeScene();status.textContent=e.message==='RESOURCES_REQUIRED'?txt('نزّل البطاقات من إدارة الموارد لعرضها ثلاثي الأبعاد.','Download cards in Resource manager to preview them in 3D.'):txt('تعذر تحميل WebGL أو النموذج. تفاصيل الخطأ: ','WebGL/model load failed: ')+String(e.message).slice(0,100);}}
 }
 const controls=el('div',{class:'social-actions'},btn(txt('افتح','Open'),()=>{audio?.preload();controller?.activate();},'gold'),btn(txt('تخطي','Skip'),()=>controller?.skip(),'blue'),btn(txt('إعادة العرض','Replay'),mount,'blue'),btn(txt('إدارة الموارد','Resources'),async()=>{(await import('../../js/ui/resources.js')).openResources();},'blue small'));body.append(controls);
 for(const input of [profile,rarity,kind])input.addEventListener('change',mount);
 interval=setInterval(()=>{if(scene){const s=scene.stats();stats.textContent=`${s.frames} frames · median ${s.medianMs.toFixed(1)} ms · p95 ${s.p95Ms.toFixed(1)} ms · ${s.drawCalls} draws`;body.dataset.sceneReady='true';}},1000);
 mount();return m;
}
