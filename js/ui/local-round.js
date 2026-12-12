import {checkpoint,restoreCheckpoint} from '../core/checkpoint.js';
import {generateLevel} from '../core/levels.js';
const key=owner=>`arab-kingdom-local-round-v1:${owner}`;
// One owner-bound, standard local round. Never uploaded or trusted as an economy result.
export function loadLocalRound(owner,level){
 try{
  const raw=localStorage.getItem(key(owner));if(!raw||raw.length>160000)return null;
  const data=JSON.parse(raw);if(data?.level?.id!==level||data?.state?.status!=='playing'||JSON.stringify(data.level)!==JSON.stringify(generateLevel(level)))return null;
  return restoreCheckpoint(data,owner);
 }catch{return null;}
}
export function saveLocalRound(owner,game,started){
 try{
  if(game.status!=='playing'){localStorage.removeItem(key(owner));return true;}
  const data=JSON.stringify(checkpoint(game,owner,started));if(data.length>160000)return false;
  localStorage.setItem(key(owner),data);return true;
 }catch{return false;}
}
