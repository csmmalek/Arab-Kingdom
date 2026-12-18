import {seasonProgress} from '../core/local-rewards.js';
import {loadJournal,journeyOwner} from './journal.js';
import {db} from './store.js';
import {el,btn,modal} from './dom.js';
export function openSeasonPass(){
 const owner=journeyOwner(),en=db.settings.lang==='en',txt=(ar,enText)=>en?enText:ar,body=el('div',{class:'season-pass'}),m=modal(txt('مسار الموسم · 50 مستوى','Season track · 50 levels'),body);
 const state=seasonProgress(loadJournal(owner).season);
 body.append(el('p',{class:'note'},txt('مسار محلي مجاني. أول فوز بكل مرحلة في الشهر يمنح 20 نقطة + 10 لكل نجمة. 100 نقطة لكل مستوى. لا شراء مدفوع ولا نقاط أحداث سحابية بعد؛ إطار GIF النهائي لم يُضف بعد ولا يُعرض كمكافأة قابلة للجمع.','Free local track. First victory per level this month: 20 points plus 10 per star. 100 points per tier. Paid purchases/cloud event points and the final downloaded GIF reward are not connected yet.')),
 el('h3',{},`${state.id} · ${state.points} ${txt('نقطة','points')} · ${state.tier}/50`),el('progress',{max:5000,value:state.points,'aria-label':txt('تقدم الموسم','Season progress')}),
 el('div',{class:'season-tiers'},...Array.from({length:50},(_,i)=>el('article',{class:`season-tier ${state.tier>i?'earned':''}`},el('b',{},String(i+1)),el('small',{},`${(i+1)*100} ${txt('نقطة','points')}`),el('span',{},state.tier>i?'★':'◇')))),btn(txt('إغلاق','Close'),()=>m.close(),'blue'));
}
