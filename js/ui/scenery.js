import {animOn,prefs} from './prefs.js';
import {gardenLife} from './garden-life.js';
import {kingdomScene} from './kingdom-scene.js';
import { el, img } from './dom.js';

// Shared sunny kingdom identity. No snowstorm decoder behind the lobby.
export function scenery(home = false, region = null) {
  if (region) {
    const art=el('div',{class:'region-backdrop'});
    art.innerHTML=kingdomScene(region);
    art.querySelector('svg').setAttribute('preserveAspectRatio','xMidYMid slice');
    return el('div',{class:`scenery region-scenery region-${region.id}`,'aria-hidden':'true'},art,el('div',{class:'scene-shade'}));
  }
  return el('div', {class:`scenery sunny-scenery${home?' sunny-home':''}`,'aria-hidden':'true'},
    el('img',{class:'scene-video',src:home?'assets/scenes/palace-home.webp':'assets/gameplay/garden-castle.webp',alt:'',decoding:'async'}),
    el('div',{class:'scene-shade'}),home?gardenLife():null);
}

export function livingKing(label) {
  let greeting=null;
  const greet=()=>{
    if(greeting||!animOn()||prefs().anim==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    greeting=king.animate([{transform:'translateY(0) rotate(0)'},{transform:'translateY(-7px) rotate(-4deg)',offset:.35},{transform:'translateY(-2px) rotate(3deg)',offset:.7},{transform:'translateY(0) rotate(0)'}],{duration:850,easing:'ease-out'});
    greeting.finished.catch(()=>{}).finally(()=>{greeting=null;});
  };
  const king=el('div', { class: 'living-king', role: 'button',tabindex:'0','aria-label':label,onclick:greet,onkeydown:event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();greet();}} },img('hud_elements/king', 'king-character', ''));
  return king;
}
