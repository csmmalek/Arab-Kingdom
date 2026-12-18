import {CONFIG} from '../config/game.js';
export const freshLocalWallet=()=>({coins:500,gems:0,lastGiftDay:'',boosters:{...CONFIG.startBoosters}});
export function readLocalWallet(raw){
 const base=freshLocalWallet(),valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000;
 if(!raw)return base;
 return {coins:valid(raw.coins)?raw.coins:base.coins,gems:valid(raw.gems)?raw.gems:0,lastGiftDay:typeof raw.lastGiftDay==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(raw.lastGiftDay)?raw.lastGiftDay:'',boosters:Object.fromEntries(Object.keys(base.boosters).map(k=>[k,valid(raw.boosters?.[k])?raw.boosters[k]:base.boosters[k]]))};
}
export const seasonId=now=>new Date(now).toISOString().slice(0,7);
export function readSeason(raw,now=Date.now()){
 const id=seasonId(now);if(raw?.id!==id)return {id,points:0,levels:[]};
 const levels=[...new Set((Array.isArray(raw.levels)?raw.levels:[]).filter(n=>Number.isInteger(n)&&n>=1&&n<=500))];
 return {id,points:Number.isSafeInteger(raw.points)&&raw.points>=0?Math.min(raw.points,levels.length*50):0,levels};
}
export function seasonProgress(raw,now=Date.now()){
 const season=readSeason(raw,now);return {...season,tier:Math.min(50,Math.floor(season.points/100)),next:Math.min(5000,(Math.floor(season.points/100)+1)*100)};
}

export function claimLocalDaily(wallet,now=Date.now()){
 const day=new Date(now).toISOString().slice(0,10);if(wallet.lastGiftDay===day)return false;
 wallet.coins=Math.min(100000000,wallet.coins+100);wallet.lastGiftDay=day;return true;
}
