import {createOutbox} from '../core/outbox.js';
import {getCloudState,callFunction} from './client.js';
const owner=()=>getCloudState().user?.uid||'';
export const outbox=createOutbox({storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},currentOwner:owner,online:()=>navigator.onLine!==false,
 send:async item=>{if(item.kind==='verified')return (await import('./rounds.js')).sendVerifiedRound(item);const result=await callFunction(item.kind==='daily'?'openChest':'recordLevelResult',{...item.payload,requestId:item.id});
  // Receipt retries can return historical wallet snapshots. Only the live profile listener applies balances.
  const {wallet,profile,...receipt}=result||{};return receipt;},
 onChange:()=>document.dispatchEvent(new Event('outbox:changed'))});
let mounted=false,timer=null;
export function mountOutbox(){
 if(mounted)return;mounted=true;
 const run=async()=>{
  clearTimeout(timer);timer=null;if(document.hidden||!owner()||navigator.onLine===false)return;
  try{await outbox.flush();}catch{/* Storage failure remains visible in status UI; never discard data. */}
  try{if(owner()&&outbox.read(owner()).some(i=>i.status==='pending'))timer=setTimeout(run,60000);}catch{}
 };
 window.addEventListener('online',run);window.addEventListener('offline',()=>{clearTimeout(timer);timer=null;});
 document.addEventListener('supabase:auth',run);document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);timer=null;}else run();});
 // Submission failures schedule retry, rather than immediate tight-loop retries on internal errors.
 document.addEventListener('outbox:changed',()=>{if(!timer&&!document.hidden&&owner())timer=setTimeout(run,60000);});run();
}
