import {readLinkedItem,writeLinkedItem} from '../core/guest-link.js';
import {regionProgress} from '../core/restoration-regions.js';
import {regionScene} from './region-scene.js';
import {GARDEN_TASKS,readGarden,gardenWin,buildGarden} from '../core/garden.js';
import {estateScene} from './estate-scene.js';
import {el,btn,modal,toast} from './dom.js';
import {db,me,save} from './store.js';
import {sound} from './sound.js';
const key=()=>`arab-kingdom-garden-v1:${me().uid||me().id}`;
export function loadLocalGarden(storageKey=key()) {try{return readGarden(JSON.parse(readLinkedItem(localStorage,storageKey)));}catch{return readGarden(null);}}
export function awardGardenWin(level,owner=me().uid||me().id){
 save();
 const storageKey=`arab-kingdom-garden-v1:${owner}`,state=gardenWin(loadLocalGarden(storageKey),level);
 try{writeLinkedItem(localStorage,storageKey,JSON.stringify(state));return true;}catch{return false;}
}
export function openGarden(onPlay,{onClose}={}){
 save();
 const storageKey=key(),en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar;
 const scene=el('div',{class:'garden-art'}),info=el('div',{class:'garden-info'}),tasks=el('div',{class:'garden-tasks'});
 let busy=false,selected=null;
 const regions=el('div',{class:'restoration-region-tabs',role:'group','aria-label':txt('مناطق المملكة','Kingdom regions')});
 function draw(){
  const state=loadLocalGarden(storageKey),areas=regionProgress(state.completed.length,GARDEN_TASKS);
  if(!selected)selected=areas.find(a=>a.unlocked&&a.done<a.tasks.length)?.id||areas.at(-1).id;
  const area=areas.find(a=>a.id===selected)||areas[0],next=area.unlocked?area.tasks[area.done]:null;
  regions.replaceChildren(...areas.map(a=>btn(`${a.unlocked?'':'🔒 '}${en?a.en:a.ar} ${a.done}/${a.tasks.length}`,()=>{selected=a.id;draw();},a.id===area.id?'gold small':'blue small',{'aria-pressed':String(a.id===area.id),'data-region-tab':a.id})));
  scene.replaceChildren(area.id==='palace'?estateScene(area.done):regionScene(area.id,area.done));
  scene.setAttribute('aria-label',`${en?area.en:area.ar} — ${area.done}/${area.tasks.length}`);
  info.replaceChildren(el('strong',{},`${txt('نجوم البناء المحلية','Local building stars')} ★ ${state.stars}`),el('span',{},`${area.done}/${area.tasks.length}`),el('progress',{max:area.tasks.length,value:area.done,'aria-label':txt('تقدم الترميم','Restoration progress')}));
  if(!area.unlocked){tasks.replaceChildren(el('p',{class:'note'},txt('أكمل ترميم المنطقة السابقة لبدء بناء هذه المنطقة. المعروض هو موقعها قبل البناء.','Finish restoring the previous area to start building here. This is the unbuilt site.')));return;}
  tasks.replaceChildren(...area.tasks.map((task,i)=>el('div',{class:`garden-task ${i<area.done?'complete':task===next?'current':'locked'}`},el('span',{},i<area.done?'✓':String(i+1)),el('strong',{},en?task.en:task.ar),el('small',{},i<area.done?txt('مكتمل','Done'):`★ ${task.cost}`),task===next?btn(txt('ترميم','Restore'),()=>{
   if(busy||!m.root.isConnected)return;
   if((me().uid||me().id)!==storageKey.split(':').at(-1))return m.close();
   const result=buildGarden(loadLocalGarden(storageKey),task.id);
   if(result.status!=='ok')return toast(txt('أكمل مراحل جديدة لتحصل على نجوم البناء','Win new levels to earn building stars'));
   try{writeLinkedItem(localStorage,storageKey,JSON.stringify(result.state));}catch{return toast(txt('تعذر الحفظ؛ لم يتم البناء','Could not save; not built'));}
   busy=true;draw();sound.play('reward');
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)scene.animate([{opacity:.5,transform:'scale(.98)'},{opacity:1,transform:'scale(1)'}],{duration:650,easing:'ease-out'}).finished.catch(()=>{});
   busy=false;
  },'gold small',{disabled:state.stars<task.cost}):null)));
  if(!next){const following=areas[areas.indexOf(area)+1];tasks.append(el('p',{class:'garden-finished'},txt('اكتمل ترميم المنطقة!','Area restoration complete!')));if(following)tasks.append(btn(txt('انتقل إلى ','Continue to ')+(en?following.en:following.ar),()=>{selected=following.id;draw();},'gold'));}
 }
 const m=modal(txt('مناطق المملكة','Kingdom restoration'),[
  el('p',{class:'note'},txt('تقدم بناء محلي؛ يمكن حفظ نسخة يدوية في حسابك من الإعدادات. أول فوز بكل مرحلة يمنح نجمة بناء واحدة، منفصلة عن الرصيد السحابي. مسح بيانات التطبيق يحذف هذا التقدم.','Local building progress; optional manual account backup in Settings. First win per level grants one building star, separate from cloud currency. Clearing app data deletes this progress.')),
  regions,scene,btn(txt('تكبير تفاصيل المنطقة','Enlarge area details'),()=>{scene.classList.toggle('estate-expanded');},'blue small',{'data-estate-zoom':'true'}),info,tasks,btn(txt('العب واجمع النجوم','Play and earn stars'),()=>{m.close();onPlay?.();},'blue')],{onClose});
 m.root.querySelector('.dialog').classList.add('garden-dialog');draw();return m;
}
