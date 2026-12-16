import {GARDEN_TASKS,readGarden,gardenWin,buildGarden} from '../core/garden.js';
import {estateScene} from './estate-scene.js';
import {el,btn,modal,toast} from './dom.js';
import {db,me,save} from './store.js';
import {sound} from './sound.js';
const key=()=>`arab-kingdom-garden-v1:${me().uid||me().id}`;
export function loadLocalGarden(storageKey=key()) {try{return readGarden(JSON.parse(localStorage.getItem(storageKey)));}catch{return readGarden(null);}}
export function awardGardenWin(level,owner=me().uid||me().id){
 save();
 const storageKey=`arab-kingdom-garden-v1:${owner}`,state=gardenWin(loadLocalGarden(storageKey),level);
 try{localStorage.setItem(storageKey,JSON.stringify(state));return true;}catch{return false;}
}
export function openGarden(onPlay,{onClose}={}){
 save();
 const storageKey=key(),en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar;
 const scene=el('div',{class:'garden-art'}),info=el('div',{class:'garden-info'}),tasks=el('div',{class:'garden-tasks'});
 let busy=false;
 function draw(){
  const state=loadLocalGarden(storageKey),next=GARDEN_TASKS[state.completed.length];
  scene.replaceChildren(estateScene(state.completed.length));
  scene.setAttribute('aria-label',txt(`حديقة القصر — ${state.completed.length} من 6 مهام`,`Palace garden — ${state.completed.length} of 6 tasks`));
  info.replaceChildren(el('strong',{},`${txt('نجوم البناء المحلية','Local building stars')} ★ ${state.stars}`),el('span',{},`${state.completed.length}/${GARDEN_TASKS.length}`),el('progress',{max:GARDEN_TASKS.length,value:state.completed.length,'aria-label':txt('تقدم الترميم','Restoration progress')}));
  tasks.replaceChildren(...GARDEN_TASKS.map((task,i)=>el('div',{class:`garden-task ${i<state.completed.length?'complete':task===next?'current':'locked'}`},el('span',{},i<state.completed.length?'✓':String(i+1)),el('strong',{},en?task.en:task.ar),el('small',{},i<state.completed.length?txt('مكتمل','Done'):`★ ${task.cost}`),task===next?btn(txt('ترميم','Restore'),()=>{
   if(busy||!m.root.isConnected)return;
   if((me().uid||me().id)!==storageKey.split(':').at(-1))return m.close();
   const result=buildGarden(loadLocalGarden(storageKey),task.id);
   if(result.status!=='ok')return toast(txt('أكمل مراحل جديدة لتحصل على نجوم البناء','Win new levels to earn building stars'));
   try{localStorage.setItem(storageKey,JSON.stringify(result.state));}catch{return toast(txt('تعذر الحفظ؛ لم يتم البناء','Could not save; not built'));}
   busy=true;draw();sound.play('reward');
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)scene.animate([{opacity:.5,transform:'scale(.98)'},{opacity:1,transform:'scale(1)'}],{duration:650,easing:'ease-out'}).finished.catch(()=>{});
   busy=false;
  },'gold small',{disabled:state.stars<task.cost}):null)));
  if(!next)tasks.append(el('p',{class:'garden-finished'},txt('اكتملت حديقة القصر! المناطق التالية ستُضاف لاحقًا.','Palace garden restored! Further areas will be added later.')));
 }
 const m=modal(txt('ترميم حديقة القصر','Restore the palace garden'),[
  el('p',{class:'note'},txt('تقدم محلي على هذا الجهاز فقط. أول فوز بكل مرحلة يمنح نجمة بناء واحدة، منفصلة عن الرصيد السحابي. مسح بيانات التطبيق يحذف هذا التقدم.','Saved on this device only. First win per level grants one building star, separate from cloud currency. Clearing app data deletes this progress.')),
  scene,btn(txt('تكبير تفاصيل القصر','Enlarge palace details'),()=>{scene.classList.toggle('estate-expanded');},'blue small',{'data-estate-zoom':'true'}),info,tasks,btn(txt('العب واجمع النجوم','Play and earn stars'),()=>{m.close();onPlay?.();},'blue')],{onClose});
 m.root.querySelector('.dialog').classList.add('garden-dialog');draw();return m;
}
