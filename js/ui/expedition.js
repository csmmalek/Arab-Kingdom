import {expeditionState,equipExpedition} from '../core/expedition.js';
import {loadJournal,journeyOwner,saveJournalSelection} from './journal.js';
import {loadLocalGarden} from './garden.js';
import {db} from './store.js';
import {el,img,btn,modal,toast,replaceContent} from './dom.js';
export function localExpedition(owner=journeyOwner()){
 return expeditionState(loadJournal(owner),loadLocalGarden(`arab-kingdom-garden-v1:${owner}`));
}
export function openExpedition(section='companions'){
 const owner=journeyOwner(),en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar,body=el('div',{class:'expedition-loadout'}),m=modal(section==='relics'?txt('التحف الملكية','Royal relics'):txt('المرافقون','Companions'),body);
 const valid=()=>{if(journeyOwner()===owner&&m.root.isConnected)return true;m.close();return false;};
 function equip(kind,id){
  if(!valid())return;
  const result=equipExpedition(loadJournal(owner),loadLocalGarden(`arab-kingdom-garden-v1:${owner}`),kind,id);
  if(!result.ok)return;
  if(!saveJournalSelection(owner,result.state))return toast(txt('تعذر الحفظ؛ لم يتغير التجهيز.','Could not save; loadout unchanged.'));
  draw();
 }
 function draw(){
  if(!valid())return;const state=localExpedition(owner);
  replaceContent(body,el('p',{class:'note'},txt('تجهيزات رحلة محلية فقط، لا تغير أرصدة أو نتائج اللعب السحابي. المرافق يقترح حركة قانونية مرة في الجولة العادية المحلية؛ اختلاف المرافقين تجميلي بلا تفوق مدفوع. التحف تغيّر إطار اللوحة فقط.','Local journey loadout only; no cloud balances or results are changed. A companion suggests a legal move once per standard local round; companion differences are cosmetic, not paid advantages. Relics change only the board frame.')),
   el('h3',{},txt('المرافقون','Companions')),...state.companions.map(c=>el('article',{class:`expedition-card ${state.companion.id===c.id?'equipped':''}`,style:`--relic-accent:${c.color}`},
    img(`hud_elements/avatar${c.avatar}`,'expedition-portrait',''),el('div',{},el('strong',{},en?c.en:c.ar),el('p',{class:'note'},c.id==='scout'?txt('متاح منذ بداية الرحلة','Available from the start'):c.wins?txt(`${state.summary.wins}/${c.wins} انتصارات في سجل الرحلة`,`${state.summary.wins}/${c.wins} journal victories`):txt(`${state.summary.mastered}/${c.mastered} مراحل بثلاث نجوم`,`${state.summary.mastered}/${c.mastered} three-star levels`))),
    btn(state.companion.id===c.id?txt('مجهّز','Equipped'):c.unlocked?txt('تجهيز','Equip'):txt('مقفل','Locked'),()=>equip('companion',c.id),'blue small',{disabled:!c.unlocked||state.companion.id===c.id}))),
   el('h3',{},txt('تحف ترميم القصر','Palace restoration relics')),...state.relics.map(r=>el('article',{class:`expedition-card ${state.relic?.id===r.id?'equipped':''}`,style:`--relic-accent:${r.color}`},el('span',{class:'relic-emblem','aria-hidden':'true'},r.symbol),el('div',{},el('strong',{},en?r.en:r.ar),el('p',{class:'note'},txt(`ترميم القصر: ${state.stage}/${r.stage} مهام`,`Palace restoration: ${state.stage}/${r.stage} tasks`))),
    btn(state.relic?.id===r.id?txt('مجهّزة','Equipped'):r.unlocked?txt('تجهيز','Equip'):txt('مقفلة','Locked'),()=>equip('relic',r.id),'blue small',{disabled:!r.unlocked||state.relic?.id===r.id}))),
   state.relic?btn(txt('إزالة إطار التحفة','Remove relic frame'),()=>equip('relic',''),'blue small'):null);
  const cards=[...body.querySelectorAll('.expedition-card')];cards.forEach((card,i)=>{if(section==='relics'?i<3:i>=3)card.remove();});
  const headings=[...body.querySelectorAll('h3')];headings[section==='relics'?0:1]?.remove();
  if(section!=='relics')body.querySelector(':scope > .btn')?.remove();
 }
 draw();return m;
}
