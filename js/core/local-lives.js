import {CONFIG} from '../config/game.js';
export function lifeState(raw,now=Date.now()){
 const max=CONFIG.maxLives,period=CONFIG.lifeMinutes*60000;
 let count=Number.isInteger(raw?.count)?Math.max(0,Math.min(max,raw.count)):max;
 let at=Number.isSafeInteger(raw?.at)&&raw.at>0&&raw.at<=now?raw.at:now;
 if(count<max){const gained=Math.floor((now-at)/period);count=Math.min(max,count+gained);at+=gained*period;}
 if(count===max)at=now;
 return {count,at,next:count<max?Math.max(0,period-(now-at)):0};
}
export function spendLife(raw,now=Date.now()){const s=lifeState(raw,now);return s.count?{...s,count:s.count-1}:null;}
// Terminal local loss only; retrying the same outcome cannot consume another heart.
export function settleLifeLoss(raw,id,now=Date.now()){
 if(typeof id!=='string'||!id||id.length>100)throw Error('INVALID_LOSS_ID');
 const losses=Array.isArray(raw?.losses)?raw.losses.filter(s=>typeof s==='string'&&s.length<=100).slice(-128):[];
 const state=lifeState(raw,now);
 if(losses.includes(id))return {...state,losses};
 return {...state,count:Math.max(0,state.count-1),losses:[...losses,id].slice(-128)};
}
