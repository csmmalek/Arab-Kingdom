import {kingdomScene} from './kingdom-scene.js';
import { el } from './dom.js';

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
    el('div',{class:'scene-shade'}));
}
