import {readLinkedItem,writeLinkedItem} from '../core/guest-link.js';
import {bossVitals,readBossRecord,markBossVictory} from '../core/bosses.js';
import {el} from './dom.js';
import {db} from './store.js';
const key=owner=>`arab-kingdom-guardians-v1:${owner}`;
export function loadBossRecord(owner){try{return readBossRecord(JSON.parse(readLinkedItem(localStorage,key(owner))));}catch{return readBossRecord(null);}}
export function saveBossVictory(owner,id){try{writeLinkedItem(localStorage,key(owner),JSON.stringify(markBossVictory(loadBossRecord(owner),id)));return true;}catch{return false;}}
export function guardianArt(b){
 const horns=b.region==='forest'?'M19 31 10 9l16 11M61 31 70 9 54 20':b.region==='desert'?'M19 31 12 21l15 5M61 31 68 21l-15 5':'M20 28 17 8l14 15M60 28 63 8 49 23';
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 90" aria-hidden="true"><path d="${horns}" fill="none" stroke="${b.accent}" stroke-width="5" stroke-linejoin="round"/><path d="M14 88 19 57l21-8 21 8 5 31" fill="#294559" stroke="${b.accent}" stroke-width="2"/><path d="M19 31 40 18l21 13-4 24-17 13-17-13Z" fill="#183344" stroke="${b.accent}" stroke-width="3"/><path d="m27 38 10 4m6 0 10-4" stroke="${b.accent}" stroke-width="4"/><path d="M34 54h12M40 22v10m0 36v19" stroke="#b5c9c8" stroke-width="2"/></svg>`;
}
export function guardianHud(boss){
 const en=db.settings.lang==='en',name=el('strong',{},en?boss.en:boss.ar),phase=el('small',{'aria-live':'polite'}),hp=el('progress',{max:boss.health,value:boss.health,'aria-label':en?'Guardian health':'صحة الحارس'}),armor=el('progress',{max:boss.armor*3,value:boss.armor*3,'aria-label':en?'Guardian armor':'درع الحارس'}),numbers=el('span',{class:'guardian-numbers',dir:'ltr'});
 const portrait=el('div',{class:`guardian-portrait guardian-${boss.region}`});portrait.innerHTML=guardianArt(boss);
 const root=el('aside',{class:'guardian-hud',style:`--guardian-accent:${boss.accent}`},portrait,el('div',{class:'guardian-info'},name,hp,armor,phase),numbers);
 let lastPhase='';
 function update(cells,snapshot){
  const v=snapshot||bossVitals(cells,boss);hp.value=v.hp;armor.value=v.armor;numbers.textContent=`${v.hp}/${v.max}`;
  root.dataset.phase=v.phase;
  const phases=en?{armored:'Armor · use special attacks',exposed:'Core exposed · specials deal double damage',enraged:'Enraged · attacks every two moves',defeated:'Guardian defeated'}:{armored:'درع نشط · استخدم المساعدات',exposed:'القلب مكشوف · المساعدات ضرر مضاعف',enraged:'غاضب · هجوم كل حركتين',defeated:'هُزم الحارس'};
  phase.textContent=phases[v.phase]+(v.hp>0&&v.nextPulse?en?` · next attack: ${v.nextPulse}`:` · الهجوم بعد ${v.nextPulse}`:'');
  if(lastPhase&&lastPhase!==v.phase&&!matchMedia('(prefers-reduced-motion: reduce)').matches)portrait.animate([{transform:'scale(.94)'},{transform:'scale(1.06)'},{transform:'scale(1)'}],{duration:450});
  lastPhase=v.phase;
 }
 return {root,update};
}
export function guardianVictory(boss){
 const art=el('div',{class:'guardian-medallion'});art.innerHTML=guardianArt(boss);
 return el('div',{class:'guardian-victory',style:`--guardian-accent:${boss.accent}`},art,el('strong',{},db.settings.lang==='en'?'Guardian conquered':'انتصار على الحارس'));
}
