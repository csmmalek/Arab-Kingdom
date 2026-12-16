import {openKingdomTrials} from './kingdom-trials.js';
import {openExpedition} from './expedition.js';
import {openReplays} from './replays.js';
import {BOSSES} from '../core/bosses.js';
import {loadBossRecord,guardianArt} from './bosses.js';
import {KINGDOMS,kingdomProgress,campaignFrontier} from '../core/kingdoms.js';
import {journeySummary,ACHIEVEMENTS} from '../core/journal.js';
import {kingdomScene} from './kingdom-scene.js';
import {loadLocalGarden} from './garden.js';
import {loadJournal,journeyOwner} from './journal.js';
import {db} from './store.js';
import {el,btn,modal,toast} from './dom.js';
export function openKingdoms(onPlay,onBoss,onTrial){
 const owner=journeyOwner(),en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar;
 const body=el('div',{class:'kingdom-atlas'});
 const m=modal(txt('أطلس الممالك','Kingdom atlas'),body);
 m.root.querySelector('.dialog').classList.add('atlas-dialog');
 const valid=()=>{if(journeyOwner()===owner)return true;m.close();return false;};
 const wins=()=>loadLocalGarden(`arab-kingdom-garden-v1:${owner}`).wonLevels;
 const notice=()=>el('p',{class:'atlas-notice'},txt('الخريطة تعرض تقدم الرحلة على هذا الجهاز. نوع الجولة يظهر قبل البدء؛ المكافآت السحابية تحتاج توثيقًا. تحديات المملكة اختيارية ومحلية بلا عملات.','Map progress is stored on this device. Round type is shown before starting; cloud rewards require verification. Kingdom trials are optional and local, with no currency rewards.'));
 function launch(n){
  if(!valid())return;
  if(n>campaignFrontier(wins()))return toast(txt('أكمل المرحلة السابقة أولًا','Complete the previous level first'));
  m.close();onPlay(n);
 }
 function header(){return el('div',{class:'atlas-tabs'},onTrial?btn(txt('التحديات','Trials'),()=>{if(valid()){m.close();openKingdomTrials(onTrial);}},'gold small',{'data-open-trials':'true'}):null,btn(txt('الممالك','Kingdoms'),draw,'blue small'),btn(txt('سجل الرحلة','Journey journal'),journal,'blue small'),btn(txt('المرافقون','Companions'),()=>{if(valid()){m.close();openExpedition('companions');}},'blue small'),btn(txt('التحف','Relics'),()=>{if(valid()){m.close();openExpedition('relics');}},'blue small'));}
 function guardianCard(k,frontier){
  const boss=BOSSES.find(b=>b.region===k.id),unlocked=frontier>boss.level,done=loadBossRecord(owner).defeated.includes(boss.id);
  const art=el('div',{class:'guardian-card-art'});art.innerHTML=guardianArt(boss);
  return el('article',{class:'guardian-card',style:`--guardian-accent:${boss.accent}`},art,
   el('div',{},el('h4',{},en?boss.en:boss.ar),el('p',{},txt(`تحدٍ اختياري · يُفتح بعد المرحلة ${boss.level}`,`Optional challenge · unlocks after level ${boss.level}`)),el('small',{},txt('اكسر الدرع ثم القلب؛ هجمات دورية محدودة. وسام محلي فقط.','Break armor then core; bounded periodic attacks. Local badge only.')),
    btn(done?txt('إعادة التحدي · مُنجز','Replay challenge · completed'):txt('تحدَّ الحارس','Challenge guardian'),()=>{
      if(!valid()||campaignFrontier(wins())<=boss.level||!onBoss)return;
      m.close();onBoss(boss.id);
    },'gold small',{disabled:!unlocked||!onBoss})));}
 function draw(){
  if(!valid())return;
  const won=wins(),frontier=campaignFrontier(won);
  body.replaceChildren(header(),notice(),btn(txt(`متابعة الرحلة · المرحلة ${frontier}`,`Continue journey · Level ${frontier}`),()=>launch(frontier),'gold atlas-continue'),
   el('div',{class:'kingdom-cards'},...KINGDOMS.map(k=>{
    const p=kingdomProgress(k,won),art=el('div',{class:'kingdom-landscape'});art.innerHTML=kingdomScene(k);
    return el('article',{class:`kingdom-card ${p.unlocked?'available':'unexplored'}`,style:`--region-accent:${k.accent}`},art,
     el('div',{class:'kingdom-caption'},el('div',{},el('h3',{},en?k.en:k.ar),el('p',{},en?k.subtitleEn:k.subtitleAr)),el('span',{class:'kingdom-range',dir:'ltr'},`${k.from}–${k.to}`)),
     el('div',{class:'kingdom-progress'},el('progress',{max:p.total,value:p.won,'aria-label':en?k.en:k.ar}),el('small',{},`${p.won}/${p.total}`)),
     btn(txt(p.unlocked?'عرض المراحل':'استكشاف المنطقة',p.unlocked?'View levels':'Explore region'),()=>levels(k),'blue small'));
   })));
 }
 function levels(k){
  if(!valid())return;
  const won=new Set(wins()),frontier=campaignFrontier([...won]),art=el('div',{class:'kingdom-landscape atlas-region-hero'});art.innerHTML=kingdomScene(k);
  const records=loadJournal(owner).levels;
  body.replaceChildren(header(),art,el('h3',{},en?k.en:k.ar),notice(),
   el('div',{class:'atlas-levels',role:'group','aria-label':txt('مراحل المنطقة','Region levels')},...Array.from({length:k.to-k.from+1},(_,i)=>{
    const n=k.from+i,done=won.has(n),locked=n>frontier,stars=records[n]?.bestStars||0;
    return btn([el('b',{},String(n)),el('small',{'aria-hidden':'true'},done?(stars?'★'.repeat(stars):'✓'):locked?'🔒':'◆')],()=>launch(n),`atlas-level ${done?'complete':locked?'locked':'current'}`,{disabled:locked,'aria-label':txt(`المرحلة ${n}${locked?'، مقفلة':done?'، مكتملة':''}`,`Level ${n}${locked?', locked':done?', completed':''}`),...(n===frontier?{'aria-current':'step'}:{})});
   })),guardianCard(k,frontier),btn(txt('عودة إلى الممالك','Back to kingdoms'),draw,'blue'));
 }
 function journal(){
  if(!valid())return;
  const summary=journeySummary(loadJournal(owner));
  body.replaceChildren(header(),el('h3',{},txt('سجل الرحلة المحلية','Local journey journal')),
   el('p',{class:'atlas-notice'},txt('إحصاءات على هذا الجهاز منذ إضافة السجل، وليست رصيدًا أو إنجازات سحابية. لا تشمل الجولات القديمة التي لم تُسجّل.','Device-only statistics since the journal was added, not cloud currency or achievements. Earlier unrecorded rounds are not included.')),
   el('div',{class:'journal-stats'},...[[txt('جولات مكتملة','Rounds completed'),summary.attempts],[txt('انتصارات','Victories'),summary.wins],[txt('مراحل متقنة','Mastered levels'),summary.mastered]].map(([label,value])=>el('div',{},el('b',{},String(value)),el('small',{},label)))),
   btn(txt('مشاهدة الجولات المسجلة','Watch recorded rounds'),()=>{if(valid()){m.close();openReplays(owner);}},'gold'),
   ...ACHIEVEMENTS.map(a=>{
    const value=Math.min(summary[a.metric],a.target),done=value>=a.target;
    return el('article',{class:`journal-achievement ${done?'earned':''}`},el('span',{'aria-hidden':'true'},done?'✦':'◇'),el('div',{},el('h4',{},en?a.en:a.ar),el('p',{},en?a.descEn:a.descAr),el('progress',{max:a.target,value,'aria-label':en?a.en:a.ar})),el('small',{},`${value}/${a.target}`));
   }),btn(txt('عودة إلى الممالك','Back to kingdoms'),draw,'blue'));
 }
 draw();return m;
}
