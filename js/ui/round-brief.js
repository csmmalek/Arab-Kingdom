import {el,img,btn,modal} from './dom.js';
import {db} from './store.js';
import {goalArt} from './game-view.js';
import {BLOCKERS} from '../core/defs.js';
export function roundBrief(level,{cloud=false,onStart}={}){
 const en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar;
 const names={lion:['الشمس','Sun'],hexagon:['الزمرد','Emerald'],diamond:['الجوهرة','Diamond'],pearl:['اللؤلؤة','Pearl'],crown:['التاج','Crown'],key:['المفاتيح','Keys']};
 let starting=false;
 const m=modal(txt(`المرحلة ${level.id}`,`Level ${level.id}`),[
  el('p',{class:'round-brief-mode'},cloud?txt('جولة موثقة عبر الحساب','Verified account round'):txt('رحلة محلية · تعمل دون إنترنت','Local journey · playable offline')),
  el('strong',{class:'round-brief-moves'},cloud?txt('عدد الحركات يُثبت عند بدء الجولة','Move budget is confirmed when the round starts'):`${level.moves} ${txt('حركة','moves')}`),
  el('h3',{},txt('اجمع الأهداف قبل نفاد الحركات','Complete the goals before moves run out')),
  el('div',{class:'prep-goals round-brief-goals'},level.goals.map(g=>{const name=BLOCKERS[g.type]?.[en?'en':'ar']||names[g.type]?.[en?1:0]||g.type;return el('div',{class:'prep-goal'},img(goalArt(g.type),'goal-ico',name),el('b',{},String(g.count)),el('span',{},name));})),
  el('p',{class:'note'},txt('فتح المرحلة أو إلغاؤها لا يخصم قلبًا. يُخصم القلب عند تأكيد الخسارة فقط.','Opening or cancelling costs no heart. A heart is spent only on confirmed loss.')),
  cloud?el('p',{class:'note'},txt('المكافآت السحابية لا تُعتمد إلا بعد تحقق الخادم.','Cloud rewards require server verification.')):el('p',{class:'note'},txt('أول فوز بكل مرحلة يمنح نجمة بناء واحدة؛ إعادة الفوز لا تكرر النجمة.','The first win per level earns one building star; replaying does not duplicate it.')),
  btn(txt('ابدأ اللعب','Start playing'),async()=>{if(starting)return;starting=true;m.close();await onStart?.();},'gold',{'data-start-round':'true'}),
  btn(txt('رجوع','Back'),()=>m.close(),'blue'),
 ]);m.root.classList.add('round-brief');return m;
}
