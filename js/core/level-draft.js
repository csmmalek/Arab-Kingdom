import {COLORS,SPECIALS,BLOCKERS} from './defs.js';
import {ROYAL_OBSTACLES} from './royal-obstacles.js';
export const DRAFT_VERSION=1;
export const DRAFT_BRUSHES=Object.freeze(['empty','void',...Object.keys(ROYAL_OBSTACLES),...SPECIALS]);
const fail=code=>{throw Error(code);};
const exact=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
// This is a local authoring document, never an authority for a cloud reward.
export function readLevelDraft(raw,{structural=true}={}){
 if(!exact(raw,['version','level','moves','colorCount','cells','gemGoals'])||raw.version!==DRAFT_VERSION||!Number.isInteger(raw.level)||raw.level<1||raw.level>500||!Number.isInteger(raw.moves)||raw.moves<8||raw.moves>45||![4,5].includes(raw.colorCount)||!Array.isArray(raw.cells)||raw.cells.length!==64||Array.from(raw.cells).some(c=>!DRAFT_BRUSHES.includes(c)))fail('DRAFT_FORMAT');
 const gems=raw.gemGoals;if(!Array.isArray(gems)||gems.length>4||Array.from(gems).some(gem=>!exact(gem,['type','count'])||!COLORS.slice(0,raw.colorCount).includes(gem.type)||!Number.isInteger(gem.count)||gem.count<1||gem.count>300)||new Set(gems.map(g=>g.type)).size!==gems.length)fail('DRAFT_GOAL');
 const counts=new Map();for(const value of raw.cells)if(ROYAL_OBSTACLES[value])counts.set(value,(counts.get(value)||0)+1);
 if(counts.size+gems.length<1||counts.size+gems.length>4)fail('DRAFT_GOAL_LIMIT');
 if(structural){
  const open=i=>i>=0&&i<64&&raw.cells[i]!=='void'&&BLOCKERS[raw.cells[i]]?.kind!=='solid';
  if(raw.cells.filter((_,i)=>open(i)).length<16)fail('DRAFT_PLAYABLE');
  // A guaranteed unobstructed 2x3 or 3x2 work area. Disconnected islands remain
  // legal, but an entirely locked/matchless layout is not offered as validated.
  let area=false;for(let r=0;r<8;r++)for(let c=0;c<8;c++)for(const [h,w]of[[2,3],[3,2]])if(r+h<=8&&c+w<=8){let clear=true;for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++)if(!['empty',...SPECIALS].includes(raw.cells[y*8+x]))clear=false;if(clear)area=true;}
  if(!area)fail('DRAFT_WORK_AREA');
 }
 return {version:DRAFT_VERSION,level:raw.level,moves:raw.moves,colorCount:raw.colorCount,cells:[...raw.cells],gemGoals:gems.map(g=>({...g}))};
}
export function draftFromLevel(level){
 const cells=Array(64).fill('empty');for(const[r,c]of level.voids)cells[r*8+c]='void';for(const b of level.blockers){if(!ROYAL_OBSTACLES[b.type])fail('DRAFT_OBSTACLE');cells[b.r*8+b.c]=b.type;}for(const s of level.specials)if(cells[s.r*8+s.c]==='empty')cells[s.r*8+s.c]=s.type;
 const gems=level.goals.filter(g=>COLORS.includes(g.type)).map(({type,count})=>({type,count}));return readLevelDraft({version:1,level:level.id,moves:level.moves,colorCount:level.colors.length,cells,gemGoals:gems},{structural:false});
}
export function draftLevel(raw){
 const draft=readLevelDraft(raw),voids=[],blockers=[],specials=[],counts=new Map();draft.cells.forEach((type,i)=>{const pos={r:Math.floor(i/8),c:i%8};if(type==='void')voids.push([pos.r,pos.c]);else if(ROYAL_OBSTACLES[type]){blockers.push({type,...pos});counts.set(type,(counts.get(type)||0)+1);}else if(SPECIALS.includes(type))specials.push({type,...pos});});
 return {id:draft.level,seed:draft.level*104729,ruleset:2,moves:draft.moves,colors:COLORS.slice(0,draft.colorCount),voids,blockers,goals:[...counts].map(([type,count])=>({type,count})).concat(draft.gemGoals.map(g=>({...g}))),specials,keys:0};
}
export function createDraftHistory(initial,limit=100){let present=structuredClone(initial),past=[],future=[];return {get value(){return structuredClone(present);},get canUndo(){return past.length>0;},get canRedo(){return future.length>0;},change(next){if(JSON.stringify(next)===JSON.stringify(present))return;past.push(present);if(past.length>limit)past.shift();present=structuredClone(next);future=[];},undo(){if(!past.length)return;future.push(present);present=past.pop();},redo(){if(!future.length)return;past.push(present);present=future.pop();}};}
const key=(owner,level)=>`arab-kingdom-level-draft-v1:${owner}:${level}`;
export function saveLevelDraft(storage,owner,raw,now=Date.now()){
 if(typeof owner!=='string'||!owner||!Number.isSafeInteger(now)||now<0)fail('DRAFT_OWNER');const draft=readLevelDraft(raw,{structural:false});storage.setItem(key(owner,draft.level),JSON.stringify({owner,draft,savedAt:now}));return draft;
}
export function loadLevelDraft(storage,owner,level){if(!owner)fail('DRAFT_OWNER');const value=storage.getItem(key(owner,level));if(value===null)return null;let doc;try{doc=JSON.parse(value);}catch{fail('DRAFT_STORAGE');}if(doc?.owner!==owner||doc?.draft?.level!==level)fail('DRAFT_OWNER');return readLevelDraft(doc.draft,{structural:false});}
