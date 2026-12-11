import { el, img } from './dom.js';

let activeVideo = null;
let activeSceneCleanup = null;
document.addEventListener('visibilitychange', () => {
  if (!activeVideo?.isConnected) { activeVideo = null; return; }
  if (document.hidden) activeVideo.pause();
  else activeVideo.play().catch(() => {});
});

export function scenery(home = false) {
  activeSceneCleanup?.(); activeSceneCleanup = null;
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
  const stage = el('div', { class: 'palace-stage', 'aria-hidden': 'true', 'data-scene': 'loading' });
  const root = el('div', { class: 'scenery castle-scenery palace-home', 'aria-hidden': 'true' },
    el('img', { class: 'castle-backdrop', src: 'assets/full_screens/castle_scene.png', alt: '', draggable: 'false' }), stage, el('div', { class: 'scene-shade' }));
  requestAnimationFrame(async () => {
    if (!root.isConnected || !('WebGLRenderingContext' in window)) { stage.dataset.scene='fallback'; return; }
    try {
      const { mountPalace } = await import('./palace-3d.js');
      if (!root.isConnected) return;
      activeSceneCleanup = mountPalace(stage, root.parentElement?.querySelector('.living-king'));
    } catch { stage.dataset.scene='fallback'; }
  });
  return root;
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
