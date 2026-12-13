// Opt-in local encounters. Campaign levels and server-authoritative economy are untouched.
import {Game} from './engine.js';
import {COLORS} from './defs.js';
import {KINGDOMS} from './kingdoms.js';
export const BOSSES=KINGDOMS.map((k,i)=>({id:`guardian-${k.id}`,region:k.id,level:k.from+9,
 ar:['حارس البلور','سلطان الرمال','حارس الجذور','عملاق الجمر','فارس الكسوف'][i],
 en:['Crystal Warden','Sand Sultan','Root Keeper','Ember Colossus','Eclipse Knight'][i],
 health:[8,10,8,12,12][i],armor:[2,2,3,2,3][i],pulseEvery:[3,4,4,4,3][i],
 pulse:['ice1','chain','ice1','ice2','chain'][i],moves:[32,34,34,36,36][i],accent:k.accent}));
export function bossForId(id){return BOSSES.find(b=>b.id===id)||null;}
export function bossLevel(boss){
 const armor=[[2,2],[2,5],[5,2]].slice(0,boss.armor).map(([r,c])=>({type:'armored',r,c}));
 return {id:boss.level,seed:boss.level*104729+731,moves:boss.moves,colors:[...COLORS],voids:[],keys:0,
 blockers:[{type:'giant',r:3,c:3},...armor],goals:[{type:'armored',count:boss.armor},{type:'giant',count:1}],
 specials:[{type:'rocketH',r:2,c:0},{type:'tnt',r:1,c:4},{type:'propeller',r:6,c:6}]};
}
export function bossVitals(cells,boss){
 const cores=new Map(),armors=new Map();
 for(const c of cells){if(c.block?.type==='giant')cores.set(c.block.id,c.block);if(c.over?.type==='armored')armors.set(c.over.id,c.over);}
 const hp=[...cores.values()].reduce((n,b)=>n+b.hp,0),armor=[...armors.values()].reduce((n,b)=>n+b.hp,0);
 return {hp,max:boss.health,armor,armorMax:boss.armor*3,phase:hp===0?'defeated':armor>0?'armored':hp<=boss.health/2?'enraged':'exposed'};
}
export class BossGame extends Game{
 constructor(boss,seed){
  super(bossLevel(boss),seed);this.boss=boss;
  const core=this.cells.find(c=>c.block?.type==='giant')?.block;
  if(core)core.hp=core.max=boss.health;
  this.frames=[];
 }
 damageBlocker(obj,source,ctx,i){
  if(obj.type==='giant'){
   if(this.cells.some(c=>c.over?.type==='armored')||ctx.hit.has(obj.id))return false;
   // Exposed core: special attacks deal two HP, still only once per wave for the shared 2x2 object.
   if(source==='blast'&&obj.hp>1)obj.hp--;
  }
  return super.damageBlocker(obj,source,ctx,i);
 }
 snap(fx=[],kind='state',meta=null){
  super.snap(fx,kind,meta);
  if(this.boss){
   const vitals=bossVitals(this.cells,this.boss),interval=vitals.phase==='enraged'?2:this.boss.pulseEvery;
   this.frames.at(-1).boss={...vitals,turn:this.turn,nextPulse:interval-this.turn%interval};
  }
 }
 endTurn(){
  // Resolve existing engine mechanics first. Never attack after the guardian has fallen.
  super.endTurn();
  const vitals=bossVitals(this.cells,this.boss);
  if(vitals.hp<=0||this.moves<=0)return;
  const interval=vitals.phase==='enraged'?2:this.boss.pulseEvery;
  if(this.turn%interval!==0)return;
  // At most two summoned overlays at once; never cover a special, key or existing obstacle.
  const overlays=this.cells.filter(c=>c.over&&c.over.type!=='armored').length;
  if(overlays>=2)return;
  const eligible=this.cells.filter(c=>!c.void&&!c.block&&!c.over&&c.piece&&!c.piece.special&&!c.piece.key);
  if(!eligible.length)return;
  const cell=eligible[this.rng.int(eligible.length)];
  this.place(this.boss.pulse,Math.floor(cell.i/8),cell.i%8);
  this.snap([{type:'bossPulse',cell:cell.i}],'transform');
 }
}
// Small independent local victory record. No first-win campaign stars, coins or paid items.
export function readBossRecord(raw){
 const out={version:1,defeated:[]};
 if(raw?.version===1&&Array.isArray(raw.defeated))out.defeated=[...new Set(raw.defeated.filter(id=>bossForId(id)))];
 return out;
}
export function markBossVictory(raw,id){
 const s=readBossRecord(raw);return bossForId(id)?{...s,defeated:[...new Set([...s.defeated,id])]}:s;
}
