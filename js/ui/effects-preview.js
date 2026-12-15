import {el,img,btn,modal} from './dom.js';
import {boosterFX} from './booster-fx.js';
import {sound} from './sound.js';
import {victoryArt,celebrateVictory} from './victory.js';
import {matchCue,PIECE_TINT} from './match-cue.js';
import {travelFrames} from './piece-motion.js';
import {zapArrival,zapRelease} from './fx-timeline.js';
import {db} from './store.js';

// A presentation sandbox using production renderers/audio, never an economy round.
export function openEffectsPreview(){
 const en=db.settings.lang==='en',t=(ar,eng)=>en?eng:ar;
 const board=el('div',{class:'board effects-board',dir:'ltr'}),tiles=el('div',{class:'layer'}),pieces=el('div',{class:'layer'}),layer=el('div',{class:'layer fx'});
 const colors=Object.keys(PIECE_TINT),nodes=[];
 for(let i=0;i<64;i++){
  const position=`transform:translate(${i%8*100}%,${Math.floor(i/8)*100}%)`;
  tiles.append(el('div',{class:'cell tile',style:position}));
  const node=el('div',{class:'cell piece',style:position},img(`match3_gems/${colors[(i%8+Math.floor(i/8)*2)%5]}`,'gem',''));nodes.push(node);pieces.append(node);
 }
 board.append(tiles,pieces,layer);
 const stage=el('div',{class:'effects-stage'},board),controls=el('div',{class:'effects-controls'}),status=el('p',{class:'note',role:'status'},t('معاينة فقط — لا تستهلك أدوات أو رصيد. اضغط لتسمع الأصوات.','Preview only — no inventory or balance is spent. Tap to hear audio.'));
 const m=modal(t('معاينة المؤثرات والأصوات','Effects and sound preview'),[status,stage,controls]);
 const fx=boosterFX(layer,board,8),cue=matchCue();let busyUntil=0,disposed=false;
 const timers=new Set();const later=(fn,ms)=>{const id=setTimeout(()=>{timers.delete(id);if(!disposed&&!document.hidden)fn();},ms);timers.add(id);};
 const backgroundVideo=document.querySelector('.home video');const resumeVideo=backgroundVideo&&!backgroundVideo.paused;backgroundVideo?.pause();
 const tracked=new Set();const animate=(node,frames,options)=>{const a=node.animate(frames,options);tracked.add(a);a.onfinish=a.oncancel=()=>tracked.delete(a);};
 function action(ar,eng,fn,duration=1400){controls.append(btn(t(ar,eng),()=>{if(disposed||performance.now()<busyUntil)return;busyUntil=performance.now()+duration;sound.unlock();fn();},'blue small'));}
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||db.settings.anim!=='full'||db.settings.power;
 action('مطابقة وكومبو','Match / cascade',()=>{
  const options=cue.next(20);sound.play('match',options);
  for(const i of [26,27,28]){fx.match(i,PIECE_TINT[colors[(i%8+Math.floor(i/8)*2)%5]]);if(!reduced())animate(nodes[i].firstChild,[{transform:'scale(1)',opacity:1},{transform:'scale(.15)',opacity:0,offset:.45},{transform:'scale(1)',opacity:1}],{duration:500});}
 },550);
 action('السقوط','Landing',()=>{for(const i of [10,18,26,34])if(!reduced())animate(nodes[i],travelFrames(i-16,i,'fall'),{duration:380,easing:'cubic-bezier(.42,0,.9,.62)'});later(()=>sound.play('land',{volume:.7}),380);},600);
 action('الصاروخ','Rocket',()=>fx.effect({type:'row',r:3,from:27}));
 action('القنبلة والهزّة','Bomb / shake',()=>fx.effect({type:'blast',cell:27,radius:2}));
 action('الكهرباء','Lightning',()=>fx.effect({type:'zap',from:27,to:[2,13,18,32,44,53,61]}),1800);
 action('كسر الجليد','Ice break',()=>{fx.effect({type:'crack',cell:27,blocker:'ice1',destroyed:true,max:1});sound.play('crack');},700);
 action('احتفال الفوز','Victory',()=>{const win=modal(t('انتصار!','Victory!'),[victoryArt(3),el('p',{},t('معاينة احتفال فقط — دون مكافآت.','Celebration preview only — no rewards.'))]);celebrateVictory(win.root);},1200);
 for(const [special,ar,eng] of [['propeller','ضوء + مروحة','Light + propeller'],['tnt','ضوء + قنبلة','Light + bomb'],['rocketH','ضوء + صاروخ','Light + rocket']])action(ar,eng,()=>{
  const targets=[2,13,18,32,44,53,61],zap={type:'zap',from:27,to:targets};fx.effect(zap);
  const art={propeller:'propeller',tnt:'barrel',rocketH:'rocket-h'}[special];
  targets.forEach((cell,index)=>later(()=>{
    nodes[cell].replaceChildren(img(`new-boosters/${art}.png`,`gem ${special}`,''));
    if(!reduced())animate(nodes[cell].firstChild,[{transform:'scale(.6)'},{transform:'scale(1.12)',offset:.65},{transform:'scale(1)'}],{duration:170});
  },zapArrival(index)));
  later(()=>{for(const cell of targets.slice(0,3))fx.effect(special==='propeller'?{type:'fly',from:cell,to:(cell+23)%64}:special==='tnt'?{type:'blast',cell,radius:2}:{type:'row',r:Math.floor(cell/8),from:cell});},zapRelease(zap));
  later(()=>{for(const cell of targets)nodes[cell].replaceChildren(img(`match3_gems/${colors[(cell%8+Math.floor(cell/8)*2)%5]}`,'gem',''));},2800);
 },3000);
 action('المروحة — الصوت الجديد','Propeller — new audio',()=>fx.effect({type:'fly',from:9,to:54}),1600);
 controls.append(btn(t('تشغيل / كتم الأصوات','Sound on / off'),()=>{sound.stopAll();db.settings.sfx=!db.settings.sfx;status.textContent=db.settings.sfx?t('الأصوات مفعّلة','Sound on'):t('الأصوات مكتومة','Sound muted');},'blue small'));
 const oldSfx=db.settings.sfx;
 const cleanup=()=>{if(disposed)return;disposed=true;for(const id of timers)clearTimeout(id);timers.clear();fx.dispose();for(const a of tracked)a.cancel();tracked.clear();sound.stopAll();db.settings.sfx=oldSfx;if(resumeVideo&&backgroundVideo.isConnected&&!document.hidden)backgroundVideo.play().catch(()=>{});observer.disconnect();document.removeEventListener('visibilitychange',visibility);};
 const visibility=()=>{if(document.hidden){fx.pause();sound.stopAll();}else fx.resume();};
 const observer=new MutationObserver(()=>{if(!m.root.isConnected)cleanup();});observer.observe(m.root.parentNode,{childList:true});document.addEventListener('visibilitychange',visibility);
 sound.preload();return m;
}
