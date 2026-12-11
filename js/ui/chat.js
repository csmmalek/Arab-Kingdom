// الدردشة: غرف الفريق والأصدقاء + إيموجي + مشاركة قلوب (محلية بلا خادم)
import { db, save, me } from './store.js';
import { sound } from './sound.js';
import { el, img, btn, toast } from './dom.js';
import { t } from './i18n.js';
import { EMOJIS, emojiArt } from '../config/emoji.js';
import { avatar } from './avatar.js';

let channel = 'clan';
let stickerOpen = false;
let activeDraw = null;
document.addEventListener('chat:update', () => activeDraw?.());

const PHRASES = [
  ['clan', 'يلا ننهي المرحلة! 🔥'],
  ['clan', 'من يحتاج قلباً؟ ❤️'],
  ['clan', 'وصلت للمرحلة 300 أخيراً 👑'],
  ['friends', 'هل نلعب معاً؟ 🤝'],
  ['friends', 'بالتوفيق في العجلة 🎡'],
];
const now = () => new Date().toISOString();
const hhmm = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function peers() {
  const clan = db.clans.find((c) => c.joined);
  const ids = channel === 'clan' ? (clan?.members || []) : db.friends;
  return db.players.filter((p) => (channel === 'clan' ? ids.includes(p.id) : ids.includes(p.id)));
}
function push(msg) {
  const list = db.chats[channel];
  list.push(msg);
  if (list.length > 140) list.splice(0, list.length - 140);
  save();
}
function friendReply() {
  const pool = peers().filter((p) => p.id !== db.meId && p.demo);
  if (!pool.length) return;
  const who = pool[Math.floor(Math.random() * pool.length)];
  const phrases = PHRASES.filter((p) => p[0] === channel);
  const text = phrases[Math.floor(Math.random() * phrases.length)][1];
  setTimeout(() => {
    push({ id: 'M-' + Date.now().toString(36), from: who.id, name: who.name, avatar: who.avatar, frame: who.frame, text, at: now() });
    document.dispatchEvent(new CustomEvent('chat:update'));
  }, 1200 + Math.random() * 1600);
}

export function chatBody(nav = () => {}) {
  const p = me();
  const list = db.chats[channel];
  const box = el('div', { class: 'chat-msgs' });
  const input = el('input', { class: 'chat-input', placeholder: t('messagePh'), maxlength: 240, 'aria-label': t('message') });
  const stickers = el('div', { class: 'stickers' });

  const draw = () => {
    box.replaceChildren(...(list.length ? list.map((m) => {
      if (m.sys) return el('div', { class: 'msg sys' },
        m.card
          ? el('div', { class: 'sys-card' }, img('ui_icons/trophy', 'sys-ico'),
            el('span', {}, el('b', {}, m.card.title), el('small', {}, m.card.sub), m.card.points ? el('i', {}, `+${m.card.points}`) : null))
          : el('span', { class: 'sys-pill' }, m.text));
      const own = m.from === db.meId;
      const person = db.players.find((x) => x.id === m.from) || { name: m.name, avatar: m.avatar, frame: m.frame };
      return el('div', { class: `msg ${own ? 'own' : ''} ${m.heart ? 'heart-msg' : ''}` },
        own ? null : avatar({ ...person, name: person.name }, 'msg-avatar'),
        el('div', { class: 'bubble' },
          el('div', { class: 'msg-meta' }, el('b', {}, own ? t('me') : person.name || m.name), el('time', {}, hhmm(m.at))),
          m.sticker ? el('img', { class: 'msg-sticker', src: emojiArt(m.sticker), alt: '' }) : null,
          m.heart ? el('div', { class: 'msg-heart' }, '❤️') : null,
          m.text ? el('p', {}, m.text) : null));
    }) : [el('div', { class: 'chat-empty' }, el('b', {}, t('chatEmpty')), el('small', {}, t('chatEmptyNote')))]));
    box.scrollTop = box.scrollHeight;
  };

  const send = (extra = {}) => {
    const text = input.value.trim();
    if (!text && !extra.sticker && !extra.heart) return;
    push({ id: 'M-' + Date.now().toString(36), from: p.id, name: p.name, avatar: p.avatar, frame: p.frame, text, at: now(), ...extra });
    input.value = '';
    sound.play('click');
    draw();
    if (Math.random() < 0.65) friendReply();
  };

  const heart = () => {
    push({ id: 'M-' + Date.now().toString(36), from: p.id, name: p.name, avatar: p.avatar, frame: p.frame, heart: true, at: now() });
    p.helped = (p.helped || 0) + 1;
    const clan = db.clans.find((c) => c.joined);
    if (clan) clan.score += 2;
    save(); sound.play('create'); draw();
    toast(t('heartSent'));
  };

  const stickerPanel = () => {
    stickers.classList.toggle('open', stickerOpen);
    if (!stickerOpen) return;
    stickers.replaceChildren(...EMOJIS.map((name) => el('button', { class: 'sticker', type: 'button', 'aria-label': name,
      onclick: () => { send({ sticker: name }); stickerOpen = false; stickers.classList.remove('open'); } },
      el('img', { src: emojiArt(name), alt: '', loading: 'lazy' }))));
    stickers.scrollTop = 0;
  };

  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
  const composer = el('div', { class: 'chat-composer' },
    el('button', { class: 'chat-tool', type: 'button', 'aria-label': t('emoji'), onclick: () => { stickerOpen = !stickerOpen; stickerPanel(); } }, '😊'),
    input,
    el('button', { class: 'chat-tool send', type: 'button', 'aria-label': t('send'), onclick: () => send() }, '➤'),
    el('button', { class: 'chat-tool heart', type: 'button', 'aria-label': t('shareHeart'), onclick: heart }, '❤'));

  const renderAll = () => { draw(); };
  activeDraw = draw;
  if (!list.length) {
    const demo = peers().find((x) => x.id !== db.meId && x.demo);
    if (demo) {
      push({ id: 'M-welcome', from: demo.id, name: demo.name, avatar: demo.avatar, frame: demo.frame, text: t('chatWelcome'), at: now() });
      if (channel === 'friends' && db.friends.length === 0) db.friends.push(demo.id);
    }
  }
  draw();
  setTimeout(() => input.focus({ preventScroll: true }), 50);

  return el('div', { class: 'chat-body' },
    el('div', { class: 'tabs chat-tabs' },
      btn(t('myTeam'), () => { channel = 'clan'; nav(); }, `tab ${channel === 'clan' ? 'selected' : ''}`),
      btn(t('friends'), () => { db.friends = db.friends.length ? db.friends : db.players.filter((x) => x.demo).slice(0, 3).map((x) => x.id); save(); channel = 'friends'; nav(); }, `tab ${channel === 'friends' ? 'selected' : ''}`)),
    box, stickers, composer);
}

/** رسائل النظام في دردشة الفريق (فتح الصناديق، التقدم، التشجيع) */
export function postClanSystem(text = '', card = null) {
  const list = db.chats.clan;
  list.push({ id: 'S-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), from: 'system', sys: true, text, card, at: new Date().toISOString() });
  if (list.length > 140) list.splice(0, list.length - 140);
  save();
  document.dispatchEvent(new CustomEvent('chat:update'));
}
