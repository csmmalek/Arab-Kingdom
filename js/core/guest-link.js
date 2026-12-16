import {readJournal} from './journal.js';
import {readGarden,RESTORATION_TASKS} from './garden.js';
import {readBossRecord} from './bosses.js';
import {readTrialRecord} from './kingdom-trials.js';
import {restoreCheckpoint} from './checkpoint.js';
import {generateLevel} from './levels.js';
import {readReplay} from './replay.js';
const TYPES=['journal','garden','trials','guardians','replays','local-round'];
const prefix=t=>`arab-kingdom-${t}-v1:`;
const bundleKey=owner=>`arab-kingdom-guest-link-v1:${owner}`;
const fail=code=>{throw Object.assign(Error(code),{code});};
function locate(key){for(const type of TYPES)if(key.startsWith(prefix(type)))return {type,owner:key.slice(prefix(type).length)};return null;}
function bundle(storage,owner){const raw=storage.getItem(bundleKey(owner));if(raw===null)return null;if(raw.length>2000000)fail('LINK_CORRUPT');let b;try{b=JSON.parse(raw);}catch{fail('LINK_CORRUPT');}if(b?.version!==1||b.owner!==owner||!b.items||TYPES.some(t=>b.items[t]!==null&&typeof b.items[t]!=='string'))fail('LINK_CORRUPT');return b;}
export function readLinkedItem(storage,key){const loc=locate(key),b=loc&&bundle(storage,loc.owner);return b?b.items[loc.type]:storage.getItem(key);}
export function writeLinkedItem(storage,key,value){const loc=locate(key),b=loc&&bundle(storage,loc.owner);if(!b){if(value===null)storage.removeItem(key);else storage.setItem(key,value);return;}b.items[loc.type]=value;const raw=JSON.stringify(b);if(raw.length>2000000)fail('LINK_TOO_LARGE');storage.setItem(bundleKey(loc.owner),raw);}
const json=raw=>raw===null?null:JSON.parse(raw);
function mergeJournal(a,b,hasTarget){const s=readJournal(a),d=readJournal(b),levels={...d.levels};for(const [id,v]of Object.entries(s.levels)){const old=levels[id];levels[id]=old?Object.fromEntries(Object.keys(v).map(k=>[k,Math.max(v[k],old[k])])):v;}return readJournal({...d,levels,wallet:hasTarget?d.wallet:s.wallet,receipts:[...new Set([...s.receipts,...d.receipts])].slice(-256),loadout:hasTarget?d.loadout:s.loadout,days:hasTarget?d.days:s.days,season:hasTarget?d.season:s.season,streak:{current:Math.max(s.streak.current,d.streak.current),best:Math.max(s.streak.best,d.streak.best)}});}
function mergeGarden(a,b){const s=readGarden(a),d=readGarden(b),wonLevels=[...new Set([...s.wonLevels,...d.wonLevels])].sort((a,b)=>a-b),completed=s.completed.length>d.completed.length?s.completed:d.completed,spent=RESTORATION_TASKS.slice(0,completed.length).reduce((n,t)=>n+t.cost,0);return readGarden({version:1,wonLevels,completed,stars:wonLevels.length-spent});}
export function guestLinkStatus(storage,source,owner){if(!source||!owner||source===owner)return {available:false};const existing=bundle(storage,owner);if(existing)return {available:false,linked:true,sourceOwner:existing.sourceOwner};let present=false;for(const type of TYPES){const raw=readLinkedItem(storage,prefix(type)+source);if(raw!==null){if(raw.length>200000)fail('LINK_TOO_LARGE');json(raw);present=true;}}return {available:present,linked:false};}
// One atomic localStorage write: guest source and existing account keys are never deleted.
// This is local journey continuity, never a cloud wallet/verified result mutation.
export function linkGuestProgress({storage,source,owner,getOwner,now=Date.now()}){
 if(getOwner()!==owner||!owner||source===owner||!/^P-[a-z0-9-]+$/i.test(source))fail('ACCOUNT_CHANGED');
 const status=guestLinkStatus(storage,source,owner);if(status.linked)return {duplicate:true};if(!status.available)fail('LINK_EMPTY');
 const items={},rawSource={},rawTarget={};for(const type of TYPES){rawSource[type]=readLinkedItem(storage,prefix(type)+source);rawTarget[type]=readLinkedItem(storage,prefix(type)+owner);if((rawTarget[type]?.length||0)>200000)fail('LINK_TOO_LARGE');json(rawTarget[type]);}
 const s=t=>json(rawSource[t]),d=t=>json(rawTarget[t]);
 items.journal=JSON.stringify(mergeJournal(s('journal'),d('journal'),rawTarget.journal!==null));items.garden=JSON.stringify(mergeGarden(s('garden'),d('garden')));
 const trials=readTrialRecord(d('trials'));for(const [id,v]of Object.entries(readTrialRecord(s('trials')).results))trials.results[id]={bestMoves:Math.max(v.bestMoves,trials.results[id]?.bestMoves??0)};items.trials=JSON.stringify(trials);
 items.guardians=JSON.stringify(readBossRecord({version:1,defeated:[...readBossRecord(s('guardians')).defeated,...readBossRecord(d('guardians')).defeated]}));
 const replays=[...(Array.isArray(d('replays'))?d('replays'):[]),...(Array.isArray(s('replays'))?s('replays'):[])].map(readReplay).filter(Boolean),seen=new Set();items.replays=JSON.stringify(replays.filter(r=>{const key=JSON.stringify(r);if(seen.has(key))return false;seen.add(key);return true;}).slice(0,3));
 items['local-round']=rawTarget['local-round'];if(items['local-round']===null){const round=s('local-round');if(round&&round.state?.status==='playing'&&JSON.stringify(round.level)===JSON.stringify(generateLevel(round.level.id,undefined,round.level.ruleset||1))&&restoreCheckpoint(round,source))items['local-round']=JSON.stringify({...round,owner});}
 if(getOwner()!==owner)fail('ACCOUNT_CHANGED');const raw=JSON.stringify({version:1,owner,sourceOwner:source,at:now,items});if(raw.length>2000000)fail('LINK_TOO_LARGE');storage.setItem(bundleKey(owner),raw);return {duplicate:false};
}
