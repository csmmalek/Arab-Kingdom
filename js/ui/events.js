// Supabase-only weekly/monthly alliance events. No fabricated competitors or local points.
import {community,getCloudState,refreshProfile} from '../cloud/client.js';
import {el,btn,modal,replaceContent,toast} from './dom.js';
import {db} from './store.js';
import {cloudError} from '../cloud/errors.js';
import {openAccount} from './account.js';
const t=(ar,en)=>db.settings.lang==='en'?en:ar;
export function eventBadges(){return el('div',{class:'event-badges'});}
export function openEventHub(){
 const body=el('div',{class:'community-panel'}),m=modal(t('أحداث التحالف','Alliance events'),body);let period='weekly',busy=false,ticket=0;
 async function draw(){const epoch=++ticket;replaceContent(body,el('p',{},t('جارٍ التحميل…','Loading…')));try{
  if(!getCloudState().user){replaceContent(body,el('p',{},t('سجّل الدخول للمشاركة.','Sign in to participate.')),btn(t('تسجيل الدخول','Sign in'),openAccount,'gold'));return;}
  const s=await community('events',{period});if(!m.root.isConnected||epoch!==ticket)return;
  replaceContent(body,el('div',{class:'social-actions'},btn(t('أسبوعي','Weekly'),()=>{period='weekly';draw();},period==='weekly'?'gold small':'blue small'),btn(t('شهري','Monthly'),()=>{period='monthly';draw();},period==='monthly'?'gold small':'blue small')));
  if(!s.clanId){body.append(el('p',{},t('انضم إلى تحالف أو أنشئ تحالفًا للمشاركة.','Join or create an alliance to participate.')),btn(t('التحالفات','Alliances'),async()=>{m.close();(await import('./screens.js')).go('clans');},'gold'));return;}
  const thresholds=period==='weekly'?[200,600,1200,2400,4000]:[500,1500,3000,6000,10000];
  body.append(el('h3',{},`${s.period} · ⚡ ${s.points}`),el('p',{class:'note'},t(`مساهمتك: ${s.own}. الانتصارات الموثّقة فقط تضيف نقاطًا. يجب المساهمة لجمع المكافأة، ولا تتكرر بعد تغيير التحالف.`,`Your contribution: ${s.own}. Only verified victories add points. Contribute to claim; changing alliances never resets claims.`)),
   ...thresholds.map((threshold,i)=>el('article',{class:'community-card'},el('b',{},`🎁 ${i+1} · ⚡ ${threshold}`),el('progress',{max:threshold,value:Math.min(threshold,s.points),'aria-label':`${t('الصندوق','Chest')} ${i+1}`}),el('span',{},`${(i+1)*100} 🪙 + ${(i+1)*2} 💎`),btn(s.claimed.includes(i+1)?'✓':t('جمع المكافأة','Claim reward'),async()=>{if(busy)return;busy=true;try{await community('eventClaim',{period,tier:i+1});await refreshProfile();await draw();}catch(e){toast(cloudError(e,db.settings.lang));}finally{busy=false;}},'gold small',{disabled:s.claimed.includes(i+1)||s.own<=0||s.points<threshold}))),
   el('h3',{},t('مساهمات الأعضاء','Member contributions')),...s.rows.map((p,i)=>el('div',{class:'community-card'},`${i+1}. ${p.name} · ⚡ ${p.points}`)),btn(t('تحديث','Refresh'),draw,'blue small'));
 }catch(e){if(m.root.isConnected)replaceContent(body,el('p',{role:'alert'},cloudError(e,db.settings.lang)),btn(t('إعادة المحاولة','Retry'),draw,'blue'));}}
 draw();return m;
}
