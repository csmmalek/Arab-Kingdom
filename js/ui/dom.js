import {boosterAsset} from '../config/booster-art.js';
import {pieceAsset} from '../config/piece-art.js';
import { sound } from './sound.js';

export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'style') n.style.cssText = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false));
  return n;
}
export const A = (path) => {path=boosterAsset(pieceAsset(path));return /\.(svg|webp|png)$/.test(path) ? `assets/${path}` : `assets/${path}.${path.startsWith('blockers/') || /hexagon|propeller|tnt/.test(path) ? 'svg' : 'webp'}`;};
// بديل بنفس الهوية إن تعطّل تحميل صورة
export function img(path, cls = '', alt = '') {
  const i = el('img', { src: A(path), class: cls, alt, draggable: 'false' });
  i.addEventListener('error', () => i.replaceWith(el('span', { class: `fallback ${cls}` }, '❄')), { once: true });
  return i;
}
export function btn(label, onClick, cls = 'blue', props = {}) {
  return el('button', { class: `btn ${cls}`, type: 'button', ...props, onclick: (e) => { sound.play('click'); sound.vibrate(); onClick?.(e); } }, label);
}
const host = () => document.getElementById('modals');
export function modal(title, body, { closable = true, onClose } = {}) {
  const previousFocus = document.activeElement;
  const close = () => {
    if (!wrap.isConnected) return;
    wrap.remove(); onClose?.();
    if (previousFocus?.isConnected) previousFocus.focus();
  };
  const wrap = el('div', { class: 'overlay' },
    el('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' },
      el('div', { class: 'dialog-title' }, title),
      closable && btn('✕', close, 'close', { 'aria-label': document.documentElement.lang === 'en' ? 'Close' : 'إغلاق' }),
      el('div', { class: 'dialog-body' }, body)));
  wrap.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && closable) { event.preventDefault(); event.stopPropagation(); close(); }
    if (event.key !== 'Tab') return;
    const controls = [...wrap.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href]')];
    if (!controls.length) { event.preventDefault(); return; }
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && (document.activeElement === first || !controls.includes(document.activeElement))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !controls.includes(document.activeElement))) { event.preventDefault(); first.focus(); }
  });
  host().append(wrap);
  queueMicrotask(() => { if (wrap.isConnected) (wrap.querySelector('input,textarea,button:not(:disabled)') || wrap.querySelector('.dialog')).focus(); });
  return { close, root: wrap };
}
export const closeAll = () => host().replaceChildren();
export function toast(msg) {
  document.querySelectorAll('#app > .toast').forEach((node) => node.remove());
  const n = el('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }, msg);
  document.getElementById('app').append(n);
  setTimeout(() => n.remove(), 1800);
}

// Native replaceChildren stringifies null/undefined; use the same filtering as el().
export function replaceContent(node,...children){node.replaceChildren(...children.flat(Infinity).filter(x=>x!==null&&x!==undefined&&x!==false));}
