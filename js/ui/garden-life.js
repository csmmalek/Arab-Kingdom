import {el,img} from './dom.js';

// A bounded home-only ambient scene: compositor transforms, no JS frame loop,
// no video decoder, random timers, rewards or network requests.
export function gardenLife(){
 const butterfly=tone=>el('span',{class:`garden-butterfly ${tone}`},el('i',{class:'butterfly-wing left'}),el('i',{class:'butterfly-wing right'}),el('i',{class:'butterfly-body'}));
 const root=el('div',{class:'garden-life','aria-hidden':'true'},
  el('div',{class:'garden-flight butterfly-route first'},butterfly('gold')),
  el('div',{class:'garden-flight butterfly-route second'},butterfly('rose')),
  el('div',{class:'garden-flight bird-route'},img('ui_icons/garden-bird.svg','garden-bird','')),
  img('ui_icons/garden-sprig.svg','garden-sprig sprig-left',''),
  img('ui_icons/garden-sprig.svg','garden-sprig sprig-right',''),
  el('div',{class:'garden-river-glint'}));
 // One owner for visibility pause; remove the listener on navigation, including
 // repeated home mounts. CSS handles user motion/quality/power preferences.
 let observer;
 const sync=()=>root.classList.toggle('ambient-paused',document.hidden);
 queueMicrotask(()=>{
  if(!root.isConnected)return;
  sync();document.addEventListener('visibilitychange',sync);
  const stage=document.getElementById('stage')||root.parentNode;
  observer=new MutationObserver(()=>{if(!root.isConnected){document.removeEventListener('visibilitychange',sync);observer.disconnect();}});
  observer.observe(stage,{childList:true,subtree:true});
 });
 return root;
}
