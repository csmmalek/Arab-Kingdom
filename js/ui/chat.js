// واجهة محلية فقط؛ لا اتصال بخدمة الحدث ولا رسائل آلية توهم بوجود لاعبين.
import { chatMessage } from '../core/chat-policy.js';
import { db, me, save } from './store.js';
import { el, btn, toast } from './dom.js';
import { t } from './i18n.js';
let publicChannel = 'friends';
export function chatBody(clanId = null) {
  const root = el('section', { class: 'chat-panel' });
  function draw() {
    const key = clanId ? `clan:${clanId}` : publicChannel;
    db.chats ??= {};
    // احتفظ برسائل التحالف القديمة مع أول تحالف يفتحها اللاعب.
    if (clanId && !db.chats[key] && Array.isArray(db.chats.clan)) { db.chats[key] = db.chats.clan; delete db.chats.clan; }
    const messages = db.chats[key] ??= [];
    const list = el('div', { class: 'chat-messages', role: 'log', 'aria-label': t('chat') });
    db.blockedPlayers ??= [];
    for (const message of messages.slice(-140).filter(m => !db.blockedPlayers.includes(m.from))) {
      const own = message.from === me().id;
      list.append(el('article', { class: 'chat-bubble' }, el('strong', {}, message.name), el('p', {}, message.text),
        own ? btn(t('deleteMessage'), () => { messages.splice(messages.indexOf(message), 1); save(); draw(); }, 'blue small') :
        el('div', { class: 'row' },
          btn(t('blockLocal'), () => { db.blockedPlayers.push(message.from); save(); draw(); }, 'blue small'),
          btn(t('reportLocal'), () => {
            if (db.reports.some(r => r.messageAt === message.at && r.from === me().id && r.target === message.from)) return;
            db.reports.push({ id: 'R-' + Date.now().toString(36), from: me().id, target: message.from, reason: String(message.text).slice(0, 240), messageAt: message.at, status: 'open', at: Date.now() });
            save(); toast(t('reportSaved'));
          }, 'blue small'))));
    }
    if (!messages.length) list.append(el('p', { class: 'empty-state' }, t('chatEmpty')));
    const input = el('input', { class: 'field', maxlength: 240, placeholder: t('message'), 'aria-label': t('message') });
    const form = el('form', { class: 'chat-compose', onsubmit: (event) => {
      event.preventDefault();
      const now = Date.now(), result = chatMessage(input.value, now, db.chatLastSent || 0);
      if (result.error) return toast(t(result.error === 'rate' ? 'chatWait' : 'chatInvalid'));
      const text = result.text; db.chatLastSent = now;
      messages.push({ from: me().id, name: me().name, text, at: Date.now() });
      if (messages.length > 140) messages.splice(0, messages.length - 140);
      save(); draw(); root.querySelector('input').focus();
    } }, input, el('button', { class: 'btn gold', type: 'submit' }, t('send')));
    root.replaceChildren(el('h2', { class: 'page-title' }, t(clanId ? 'clanChat' : 'chat')),
      el('p', { class: 'note' }, t('localChat')),
      ...(!clanId ? [el('div', { class: 'tabs' }, ['friends', 'world'].map((channel) => btn(t(channel), () => { publicChannel = channel; draw(); }, `tab ${publicChannel === channel ? 'selected' : ''}`, { 'aria-pressed': String(publicChannel === channel) }))) ] : []), list, form);
  }
  draw(); return root;
}
