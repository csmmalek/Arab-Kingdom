import { el, img } from './dom.js';

let activeVideo = null;
document.addEventListener('visibilitychange', () => {
  if (!activeVideo?.isConnected) { activeVideo = null; return; }
  if (document.hidden) activeVideo.pause();
  else activeVideo.play().catch(() => {});
});

export function scenery(home = false) {
  if (activeVideo) { activeVideo.pause(); activeVideo = null; }
  if (!home) {
    const video = el('video', {
      class: 'scene-video', src: 'assets/icy_castle_snowstorm.mp4',
      autoplay: true, loop: true, muted: true, playsinline: true,
      preload: 'metadata', poster: 'assets/full_screens/castle_scene.png',
      'aria-hidden': 'true', tabindex: '-1',
    });
    video.muted = true;
    activeVideo = video;
    requestAnimationFrame(() => { if (video.isConnected && !document.hidden) video.play().catch(() => {}); });
    return el('div', { class: 'scenery video-scenery', 'aria-hidden': 'true' }, video, el('div', { class: 'scene-shade' }));
  }
  const snow = el('div', { class: 'snowfall', 'aria-hidden': 'true' });
  for (let i = 0; i < 48; i++) {
    const depth = i % 3;
    snow.append(el('i', { class: `snowflake depth-${depth}`, style:
      `--x:${(i * 37.7) % 110}%;--drift:${20 + i % 7 * 9}px;--flake:${2 + depth * 2}px;--duration:${8 + i % 9}s;--delay:-${i * .73}s;--alpha:${.3 + depth * .2}` }));
  }
  return el('div', { class: 'scenery castle-scenery', 'aria-hidden': 'true' },
    el('img', { class: 'castle-backdrop', src: 'assets/full_screens/castle_scene.png', alt: '', draggable: 'false' }),
    el('div', { class: 'castle-aura' }), snow, el('div', { class: 'scene-shade' }));
}

export function livingKing(label) {
  let timer;
  const king = el('button', { class: 'living-king', type: 'button', 'aria-label': label,
    onclick: () => {
      clearTimeout(timer);
      king.classList.remove('king-greeting');
      void king.offsetWidth;
      king.classList.add('king-greeting');
      timer = setTimeout(() => king.classList.remove('king-greeting'), 1200);
    },
  }, img('hud_elements/king', 'king-character', ''));
  return king;
}
