import {readLinkedItem,writeLinkedItem} from '../core/guest-link.js';
import {readReplay,replayPlayer} from '../core/replay.js';
import {journeyOwner} from './journal.js';
import {db} from './store.js';
import {el,img,btn,modal} from './dom.js';
const key=owner=>`arab-kingdom-replays-v1:${owner}`;
export function loadReplays(owner){
 try{const raw=readLinkedItem(localStorage,key(owner));if(!raw||raw.length>160000)return [];const items=JSON.parse(raw);return Array.isArray(items)?items.slice(0,3).map(readReplay).filter(Boolean):[];}catch{return [];}
}
export function saveReplay(owner,raw){
 const replay=readReplay(raw);if(!replay)return false;
 try{writeLinkedItem(localStorage,key(owner),JSON.stringify([replay,...loadReplays(owner)].slice(0,3)));return true;}catch{return false;}
}
export function openReplays(owner=journeyOwner()){
 const en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar,body=el('div',{class:'replay-library'}),m=modal(txt('إعادة مشاهدة الجولات','Round replays'),body);
 let timer=null,disposed=false,player=null;
 const stop=()=>{clearTimeout(timer);timer=null;};
 const valid=()=>{if(!disposed&&m.root.isConnected&&journeyOwner()===owner)return true;stop();m.close();return false;};
 const visibility=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',visibility);
 const observer=new MutationObserver(()=>{if(!m.root.isConnected){disposed=true;stop();document.removeEventListener('visibilitychange',visibility);observer.disconnect();}});observer.observe(m.root.parentNode,{childList:true});
 const disclaimer=()=>el('p',{class:'note'},txt('مشاهدة محلية للتعلم؛ لا صرف أدوات أو مكافآت أو تعديل للتقدم. آخر 3 جولات عادية مكتملة منذ إضافة الميزة، حتى 160 إجراء. الجولات القديمة أو المعدّلة والحراس غير مدعومة.','Local study playback; no tool spending, rewards or progress changes. Last 3 completed standard rounds since this feature, up to 160 actions. Older/custom rounds and guardians are unsupported.'));
 function library(){
  if(!valid())return;stop();player=null;const items=loadReplays(owner);
  body.replaceChildren(disclaimer(),...items.map(r=>btn(`${txt('مرحلة','Level')} ${r.level} · ${r.status==='won'?txt('فوز','Win'):txt('خسارة','Loss')} · ${r.actions.length} ${txt('إجراء','actions')}`,()=>watch(r),'blue')),items.length?btn(txt('حذف الإعادات من هذا الجهاز','Delete device replays'),()=>{const confirm=modal(txt('حذف الإعادات؟','Delete replays?'),btn(txt('تأكيد الحذف','Confirm deletion'),()=>{confirm.close();if(!valid())return;try{writeLinkedItem(localStorage,key(owner),null);library();}catch{body.prepend(el('p',{role:'alert'},txt('تعذر الحذف.','Deletion failed.')));}},'gold'));},'blue small'):el('p',{},txt('أكمل جولة عادية لتظهر هنا.','Complete a standard round to see it here.')));
 }
 function watch(raw){
  if(!valid())return;stop();try{player=replayPlayer(raw);draw();}catch{failure();}
 }
 function failure(){stop();body.replaceChildren(el('p',{role:'alert'},txt('تعذر تشغيل هذه الإعادة، أو اختلف إصدار المحرك. لم يتغير تقدمك.','Replay unavailable or engine version changed. Your progress was not changed.')),btn(txt('عودة','Back'),library,'blue'));}
 function step(){if(!valid()||!player)return false;try{const advanced=player.next();draw();return advanced&&!player.done;}catch{failure();return false;}}
 function autoplay(){stop();if(document.hidden||!valid()||!player||player.done)return;const tick=()=>{timer=null;if(!valid()||document.hidden)return;if(step())timer=setTimeout(tick,850);};timer=setTimeout(tick,850);}
 function draw(){
  if(!valid()||!player)return;
  const {game,replay}=player;
  const board=el('div',{class:'replay-board',dir:'ltr',role:'img','aria-label':txt('لوحة الجولة المسجلة','Recorded round board')},...game.cells.map(c=>{
   const block=c.block||c.over,p=c.piece;
   return el('div',{class:`replay-cell${c.void?' replay-void':''}`},p?img(p.special?({rocketH:'new-boosters/rocket-h.png',rocketV:'new-boosters/rocket-v.png',propeller:'new-boosters/propeller.png',tnt:'new-boosters/barrel.png',light:'new-boosters/light.png'})[p.special]:`match3_gems/${p.color}`,'',''):null,
    block?el('small',{class:'replay-obstacle'},`${block.type} ${block.hp??''}`):null,p?.key?el('small',{class:'replay-key'},'🔑'):null);
  }));
  body.replaceChildren(disclaimer(),el('h3',{},`${txt('مرحلة','Level')} ${replay.level} · ${player.position}/${replay.actions.length}`),board,
   el('p',{},`${txt('الحركات المتبقية','Moves left')}: ${game.moves} · ${game.goals.map(g=>`${g.type}: ${g.left}`).join(' · ')}`),
   player.done?el('p',{role:'status',class:'note'},player.verified()?txt('✓ تطابقت النتيجة مع الجولة الأصلية.','✓ Result matches the original round.'):txt('لا تطابق؛ قد يكون المحرك قد تغير. لا تُستخدم الإعادة كمكافأة.','Mismatch; engine may have changed. Replays cannot grant rewards.')):null,
   el('div',{class:'replay-controls'},btn(txt('التالي','Next'),()=>{stop();step();},'gold small',{disabled:player.done}),btn(txt('تشغيل','Play'),autoplay,'blue small',{disabled:player.done}),btn(txt('إيقاف','Pause'),stop,'blue small'),btn(txt('من البداية','Restart'),()=>watch(replay),'blue small')),
   btn(txt('قائمة الجولات','Round list'),library,'blue'));
 }
 library();return m;
}
