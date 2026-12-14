import {kingdomScene} from './kingdom-scene.js';
import { el, img } from './dom.js';

let activeVideo = null;
document.addEventListener('visibilitychange', () => {
  if (!activeVideo?.isConnected) { activeVideo = null; return; }
  if (document.hidden) activeVideo.pause();
  else activeVideo.play().catch(() => {});
});

export function scenery(home = false, region = null) {
  if (activeVideo) { activeVideo.pause(); activeVideo = null; }
  if (region) {
    const art=el('div',{class:'region-backdrop'});
    art.innerHTML=kingdomScene(region);
    art.querySelector('svg').setAttribute('preserveAspectRatio','xMidYMid slice');
    return el('div',{class:`scenery region-scenery region-${region.id}`,'aria-hidden':'true'},art,el('div',{class:'scene-shade'}));
  }
  // Gameplay never decodes a full-screen movie behind 64 animated sprites.
  // Keep the requested animated lobby; use its actual downloaded poster in rounds.
  if(!home)return el('div',{class:'scenery gameplay-scenery','aria-hidden':'true'},el('img',{class:'scene-video',src:'assets/full_screens/castle_scene.png',alt:'',decoding:'async'}),el('div',{class:'scene-shade'}));
  const video = el('video', {
    class: 'scene-video', src: 'assets/icy_castle_snowstorm.mp4',
    autoplay: true, loop: true, muted: true, playsinline: true,
    preload: 'metadata', poster: 'assets/full_screens/castle_scene.png',
    'aria-hidden': 'true', tabindex: '-1',
  });
  video.muted = true;
  activeVideo = video;
  requestAnimationFrame(() => {
    if (video.isConnected && !document.hidden) video.play().catch(() => {});
  });
  return el('div', { class: `scenery video-scenery${home ? ' home-video' : ''}`, 'aria-hidden': 'true' },
    video, el('div', { class: 'scene-shade' }));
}

export function livingKing(label) {
  return el('div', { class: 'living-king', role: 'img', 'aria-label': label },
    img('hud_elements/king', 'king-character', ''));
}
