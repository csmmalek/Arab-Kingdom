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
export const A = (path) => (/\.[a-z0-9]+$/i.test(path) ? `assets/${path}` : `assets/${path}.${path.startsWith('blockers/') || /hexagon|propeller|tnt/.test(path) ? 'svg' : 'webp'}`);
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
  const close = () => { wrap.remove(); onClose?.(); };
  const wrap = el('div', { class: 'overlay' },
    el('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      el('div', { class: 'dialog-title' }, title),
      closable && btn('✕', close, 'close', { 'aria-label': 'close' }),
      el('div', { class: 'dialog-body' }, body)));
  host().append(wrap);
  return { close, root: wrap };
}
export const closeAll = () => host().replaceChildren();
export function toast(msg) {
  const n = el('div', { class: 'toast' }, msg);
  document.getElementById('app').append(n);
  setTimeout(() => n.remove(), 1800);
}
