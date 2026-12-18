import {readLinkedItem,writeLinkedItem} from '../core/guest-link.js';
import {KINGDOM_TRIALS,readTrialRecord,completeTrial} from '../core/kingdom-trials.js';
import {journeyOwner} from './journal.js';import {db} from './store.js';import {el,btn,modal} from './dom.js';
const key=owner=>`arab-kingdom-trials-v1:${owner}`;
export function loadTrialRecord(owner=journeyOwner()){try{return readTrialRecord(JSON.parse(readLinkedItem(localStorage,key(owner))));}catch{return readTrialRecord(null);}}
export function saveTrialVictory(owner,id,moves){if(journeyOwner()!==owner)return false;try{writeLinkedItem(localStorage,key(owner),JSON.stringify(completeTrial(loadTrialRecord(owner),id,moves)));return true;}catch{return false;}}
export function openKingdomTrials(onPlay){
 const owner=journeyOwner(),en=db.settings.lang==='en',txt=(ar,b)=>en?b:ar,record=loadTrialRecord(owner);
 const m=modal(txt('تحديات المملكة','Kingdom trials'),[
  el('p',{class:'note'},txt('ثلاثة تحديات محلية اختيارية. بلا قلوب أو أدوات مدفوعة أو مكافآت عملة؛ الإنجاز يُحفظ على هذا الجهاز فقط. لا تُستأنف الجولة بعد إغلاق التطبيق.','Three optional local trials. No hearts, paid tools or currency rewards; completion is saved on this device only. Trials do not resume after closing the app.')),
  ...KINGDOM_TRIALS.map(trial=>el('article',{class:'kingdom-trial','data-trial':trial.id},el('h3',{},en?trial.en:trial.ar),el('p',{},en?trial.descEn:trial.descAr),el('strong',{},`${trial.moves} ${txt('حركة','moves')}`),record.results[trial.id]?el('p',{class:'trial-record'},txt(`✓ مكتمل · أفضل نتيجة: ${record.results[trial.id].bestMoves} حركات متبقية`,`✓ Complete · best: ${record.results[trial.id].bestMoves} moves left`)):null,btn(txt('ابدأ التحدي','Start trial'),()=>{if(journeyOwner()!==owner)return m.close();m.close();onPlay(trial.id);},'gold',{'data-play-trial':trial.id}))),
 ]);return m;
}
