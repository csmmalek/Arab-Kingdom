import {readLinkedItem,writeLinkedItem} from '../core/guest-link.js';
import {checkpoint,restoreCheckpoint} from '../core/checkpoint.js';
import {generateLevel} from '../core/levels.js';
const key=owner=>`arab-kingdom-local-round-v1:${owner}`;
// One owner-bound, standard local round. Never uploaded or trusted as an economy result.
export function loadLocalRound(owner,level){
 try{
  const raw=readLinkedItem(localStorage,key(owner));if(!raw||raw.length>160000)return null;
  const data=JSON.parse(raw);if(data?.level?.id!==level||data?.state?.status!=='playing'||JSON.stringify(data.level)!==JSON.stringify(generateLevel(level,undefined,data.level.ruleset||1)))return null;
  const restored=restoreCheckpoint(data,owner);if(restored)restored.game.companionUsed=data.companionUsed===true;return restored;
 }catch{return null;}
}
export function saveLocalRound(owner,game,started){
 try{
  if(game.status!=='playing'){writeLinkedItem(localStorage,key(owner),null);return true;}
  const data=JSON.stringify({...checkpoint(game,owner,started),companionUsed:game.companionUsed===true});if(data.length>160000)return false;
  writeLinkedItem(localStorage,key(owner),data);return true;
 }catch{return false;}
}
