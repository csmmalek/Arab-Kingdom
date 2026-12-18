import {dailyJourney,journeySummary,ACHIEVEMENTS} from '../core/journal.js';
import {loadJournal,journeyOwner} from './journal.js';
import {db} from './store.js';
import {el,btn,modal} from './dom.js';
export function openDailyJourney(){
 const owner=journeyOwner(),en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar,body=el('div',{class:'daily-journey'}),m=modal(txt('مهام الرحلة اليومية والألقاب','Daily journey goals and titles'),body);
 function draw(){
  if(!m.root.isConnected)return;if(journeyOwner()!==owner)return m.close();
  const journal=loadJournal(owner),daily=dailyJourney(journal),summary=journeySummary(journal),earned=ACHIEVEMENTS.filter(a=>summary[a.metric]>=a.target);
  body.replaceChildren(el('p',{class:'note'},txt('أهداف محلية تُحسب من الجولات الجديدة المكتملة؛ تتجدد عند منتصف الليل UTC. ليست مهام مكافآت مالية ولا تمنح عملات أو جواهر سحابية. تغيير ساعة الجهاز يؤثر عليها.','Local goals count newly completed rounds and refresh at midnight UTC. These are not paid-reward tasks and grant no cloud coins or gems. Device clock changes affect them.')),
   el('article',{class:'journey-streak'},el('strong',{},txt(`سلسلة الانتصارات: ${summary.currentStreak}`,`Win streak: ${summary.currentStreak}`)),el('span',{},txt(`أفضل سلسلة: ${summary.bestStreak}`,`Best streak: ${summary.bestStreak}`)),el('small',{},txt('إحصاء شخصي محفوظ على الجهاز؛ خمس انتصارات متتالية تكسب لقب «سلسلة الفرسان». دون مكافأة مالية.','Device-saved personal statistic; five consecutive victories earn the Knight’s streak title. No currency reward.'))),
   el('p',{dir:'ltr'},`${daily.day} · UTC`),...daily.tasks.map(task=>el('article',{class:`journal-achievement ${task.done?'earned':''}`},el('span',{},task.done?'✦':'◇'),el('div',{},el('h4',{},en?task.en:task.ar),el('progress',{max:task.target,value:task.value,'aria-label':en?task.en:task.ar})),el('small',{},`${task.value}/${task.target}`))),
   daily.complete?el('strong',{},txt('✦ اكتملت أهداف اليوم!','✦ Today’s goals complete!')):null,
   el('h3',{},txt('ألقاب الرحلة المكتسبة','Earned journey titles')),
   earned.length?el('div',{class:'journey-titles'},...earned.map(a=>el('span',{class:'journey-title'},`✦ ${en?a.en:a.ar}`))):el('p',{class:'note'},txt('أكمل جولتك الأولى لتكسب لقب «خطوة ملكية».','Complete your first victory to earn “Royal first step”.')),
   btn(txt('تحديث الأهداف','Refresh goals'),draw,'blue small'));
 }
 draw();return m;
}
