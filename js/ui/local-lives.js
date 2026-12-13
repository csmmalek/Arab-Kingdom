import {lifeState,spendLife} from '../core/local-lives.js';
const key='arab-kingdom-local-lives-v1';
export function localLives(){let raw;try{raw=JSON.parse(localStorage.getItem(key));}catch{}const s=lifeState(raw);try{localStorage.setItem(key,JSON.stringify(s));}catch{}return s;}
export function takeLocalLife(){const s=spendLife(localLives());if(!s)return false;try{localStorage.setItem(key,JSON.stringify(s));return true;}catch{return false;}}
export function localLivesText(){const s=localLives();return s.count===5?'5 MAX':`${s.count} · ${Math.ceil(s.next/60000)}د`;}
