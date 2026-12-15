import {el,img} from './dom.js';
import {sound} from './sound.js';
import {db} from './store.js';

// Presentation only: never grants coins, stars or inventory.
export function victoryArt(stars=3){
 const count=Math.max(1,Math.min(3,Math.floor(Number(stars)||1)));
 return el('div',{class:'victory-art','data-stars':count},
  el('div',{class:'victory-halo','aria-hidden':'true'}),
  el('div',{class:'victory-medal','aria-hidden':'true'},img('ui_icons/victory-cup.svg','','')),
  el('div',{class:'victory-stars',role:'img','aria-label':`${count}/3 ★`},...[0,1,2].map(i=>el('span',{class:`victory-star ${i<count?'earned':'empty'}`,'aria-hidden':'true'},img('gameplay/lion.webp','','')))),
  el('div',{class:'victory-confetti','aria-hidden':'true'}));
}
export function celebrateVictory(root,{playSound=true}={}){
 const art=root.querySelector('.victory-art');if(!art)return()=>{};
 root.classList.add('victory-overlay');
 const animations=[],timers=new Set();let disposed=false;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches||db.settings.anim==='off'||db.settings.power||db.settings.anim==='reduced'||document.documentElement.dataset.anim==='reduced';
 const animate=(node,frames,options)=>{if(!node||disposed||reduced)return;const a=node.animate(frames,options);animations.push(a);return a;};
 const schedule=(fn,ms)=>{const t=setTimeout(()=>{timers.delete(t);if(!disposed&&root.isConnected&&!document.hidden)fn();},ms);timers.add(t);};
 const stars=[...art.querySelectorAll('.earned')];
 if(!reduced){
  animate(root.querySelector('.dialog'),[{opacity:0,transform:'translateY(36px) scale(.82)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:520,easing:'cubic-bezier(.22,1.2,.36,1)'});
  animate(art.querySelector('.victory-medal'),[{transform:'scale(.3) rotate(-20deg)',opacity:0},{transform:'scale(1.12) rotate(5deg)',opacity:1,offset:.7},{transform:'scale(1) rotate(0)',opacity:1}],{duration:700,easing:'ease-out'});
  animate(art.querySelector('.victory-halo'),[{transform:'rotate(0deg)',opacity:.3},{transform:'rotate(60deg)',opacity:.7,offset:.5},{transform:'rotate(120deg)',opacity:.3}],{duration:4800,iterations:1});
  stars.forEach((star,i)=>{animate(star,[{opacity:0,transform:'translateY(-55px) scale(2.4) rotate(-28deg)'},{opacity:1,transform:'translateY(4px) scale(.88) rotate(5deg)',offset:.75},{opacity:1,transform:'translateY(0) scale(1) rotate(0)'}],{duration:520,delay:360+i*230,fill:'backwards',easing:'cubic-bezier(.22,1,.36,1)'});schedule(()=>sound.play(['match','match2','match3'][i],{volume:.55,pitch:1+i*.05}),650+i*230);});
  const confetti=art.querySelector('.victory-confetti');
  for(let i=0;i<36;i++){
   const p=el('i',{style:`background:${['#ffd671','#88e4ff','#f893c9','#b0f09d'][i%4]};left:50%;top:42%`});confetti.append(p);
   const x=Math.sin(i*2.399)* (95+(i%5)*17),y=-60-(i%7)*19;
   const a=animate(p,[{transform:'translate(0,0) rotate(0)',opacity:0},{transform:`translate(${x*.65}px,${y}px) rotate(${i*19}deg)`,opacity:1,offset:.3},{transform:`translate(${x}px,180px) rotate(${i*37}deg)`,opacity:0}],{duration:1700+(i%4)*180,delay:320+(i%6)*65,fill:'both',easing:'cubic-bezier(.2,.65,.55,1)'});if(a)a.onfinish=()=>p.remove();
  }
 }
 if(playSound)sound.play('win');
 const cleanup=()=>{if(disposed)return;disposed=true;for(const t of timers)clearTimeout(t);timers.clear();for(const a of animations)a.cancel();art.querySelector('.victory-confetti')?.replaceChildren();observer.disconnect();if(!root.isConnected)sound.stopAll();document.removeEventListener('visibilitychange',visibility);};
 const visibility=()=>{if(document.hidden)cleanup();};
 const observer=new MutationObserver(()=>{if(!root.isConnected)cleanup();});observer.observe(root.parentNode,{childList:true});document.addEventListener('visibilitychange',visibility);
 schedule(cleanup,5200);return cleanup;
}
