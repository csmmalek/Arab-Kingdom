import {lifeState,settleLifeLoss} from '../core/local-lives.js';
const key='arab-kingdom-local-lives-v1';
const read=()=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
export function localLives(){const raw=read(),s=lifeState(raw);const losses=Array.isArray(raw?.losses)?raw.losses.filter(x=>typeof x==='string'&&x.length<=100).slice(-128):[];try{localStorage.setItem(key,JSON.stringify({...s,losses}));}catch{}return s;}
export function recordLocalLoss(id){try{localStorage.setItem(key,JSON.stringify(settleLifeLoss(read(),id)));return true;}catch{return false;}}
export function localLivesText(){const s=localLives();return s.count===5?'5 MAX':`${s.count} · ${Math.ceil(s.next/60000)}د`;}
