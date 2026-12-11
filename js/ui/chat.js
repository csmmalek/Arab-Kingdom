// الدردشة الحقيقية: العامة + فريقي (الكلان) + خاص (الأصدقاء) عبر Firebase فقط
import { db, me } from './store.js';
import { sound } from './sound.js';
import { el, btn, toast, modal } from './dom.js';
import { t } from './i18n.js';
import { EMOJIS, emojiArt } from '../config/emoji.js';
import { avatar } from './avatar.js';
import { getFirebaseState } from '../firebase/client.js';
import { subscribeChat, sendChatMessage } from '../firebase/chat.js';
import { listFriends, listBlockedUsers, blockUser } from '../firebase/social.js';
import { submitReport } from '../firebase/moderation.js';
import { friendlyFirebaseError } from '../firebase/errors.js';
import { openAccount } from './account.js';

let channel = 'clan';
let dmTargetUid = '';
let stickerOpen = false;
let unsubChat = null;
let lastChatUid = null;

if (typeof document !== 'undefined') {
  document.addEventListener('firebase:auth', (e) => {
    const nextUid = e.detail?.user?.uid || null;
    if (!nextUid || nextUid !== lastChatUid) {
      if (unsubChat) {
        try { unsubChat(); } catch { /* ignore */ }
        unsubChat = null;
      }
      dmTargetUid = '';
    }
    lastChatUid = nextUid;
  });
}

const hhmm = (v) => {
  if (!v) return '';
  if (typeof v?.toDate === 'function') return v.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (v?.seconds) return new Date(v.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export function chatBody(nav = () => {}) {
  if (unsubChat) {
    unsubChat();
    unsubChat = null;
  }

  const fb = getFirebaseState();
  const p = me();
  const box = el('div', { class: 'chat-msgs' });
  const friendBar = el('div', { class: 'row wrap' });
  const input = el('input', { class: 'chat-input', placeholder: t('messagePh'), maxlength: 240, 'aria-label': t('message') });
  const stickers = el('div', { class: 'stickers' });

  const tabsRow = el('div', { class: 'tabs chat-tabs' },
    btn(t('myTeam'), () => { channel = 'clan'; nav(); }, `tab ${channel === 'clan' ? 'selected' : ''}`),
    btn(t('privateChat'), () => { channel = 'dm'; nav(); }, `tab ${channel === 'dm' ? 'selected' : ''}`),
    btn(t('globalChat'), () => { channel = 'global'; nav(); }, `tab ${channel === 'global' ? 'selected' : ''}`),
  );

  if (!fb.configured) {
    return el('div', { class: 'chat-body' },
      tabsRow,
      el('div', { class: 'chat-empty' }, el('b', {}, t('cloudNone'))));
  }

  if (!fb.user) {
    return el('div', { class: 'chat-body' },
      tabsRow,
      el('div', { class: 'chat-empty' },
        el('b', {}, t('chatNeedSignIn')),
        btn(t('cloudSignIn'), () => openAccount(), 'gold small')));
  }

  let blockedSet = new Set();
  let currentMessages = [];
  let sending = false;

  const paintMessages = () => {
    const visible = currentMessages.filter((m) => !blockedSet.has(m.uid));
    if (channel === 'clan' && !fb.profile?.clanId) {
      box.replaceChildren(el('div', { class: 'chat-empty' }, el('b', {}, t('evNoClan')), el('small', {}, t('evNoClanNote'))));
      return;
    }
    if (channel === 'dm' && !dmTargetUid) {
      box.replaceChildren(el('div', { class: 'chat-empty' }, el('b', {}, t('pickChatFriend'))));
      return;
    }
    box.replaceChildren(...(visible.length ? visible.map((m) => {
      if (m.sys) {
        return el('div', { class: 'msg sys' }, el('span', { class: 'sys-pill' }, m.text));
      }
      const own = m.uid === fb.user.uid;
      const person = { name: m.name, avatar: m.avatar ?? 3, frame: m.frame || '' };
      return el('div', { class: `msg ${own ? 'own' : ''} ${m.heart ? 'heart-msg' : ''}` },
        own ? null : avatar(person, 'msg-avatar'),
        el('div', { class: 'bubble' },
          el('div', { class: 'msg-meta' },
            el('b', {}, own ? t('me') : (m.name || 'Player')),
            el('time', {}, hhmm(m.createdAt)),
            !own && m.uid ? btn('⚠', () => openModerationMenu(m), 'small', { 'aria-label': t('report') }) : null),
          m.sticker ? el('img', { class: 'msg-sticker', src: emojiArt(m.sticker), alt: '' }) : null,
          m.heart ? el('div', { class: 'msg-heart' }, '❤️') : null,
          m.text ? el('p', {}, m.text) : null));
    }) : [el('div', { class: 'chat-empty' }, el('b', {}, t('chatEmpty')), el('small', {}, t('chatEmptyNote')))]));
    box.scrollTop = box.scrollHeight;
  };

  function openModerationMenu(msg) {
    const area = el('textarea', { class: 'field', rows: 2, placeholder: t('reason'), 'aria-label': t('reason') });
    const m = modal(`${msg.name || ''}`, [
      area,
      el('div', { class: 'row wrap' },
        btn(t('report'), async () => {
          try {
            await submitReport({ targetUid: msg.uid, context: 'chat', reason: area.value });
            m.close();
            toast(t('reportSent'));
          } catch (e) {
            toast(friendlyFirebaseError(e, db.settings.lang));
          }
        }, 'gold small'),
        btn(t('block'), async () => {
          try {
            await blockUser(msg.uid, area.value);
            blockedSet.add(msg.uid);
            m.close();
            paintMessages();
            toast('✓');
          } catch (e) {
            toast(friendlyFirebaseError(e, db.settings.lang));
          }
        }, 'blue small')),
    ]);
  }

  const startStream = async () => {
    if (unsubChat) { unsubChat(); unsubChat = null; }
    try {
      const blocks = await listBlockedUsers();
      blockedSet = new Set(blocks.map((b) => b.uid));
    } catch { /* ignore */ }

    if (channel === 'dm') {
      try {
        const friends = await listFriends();
        if (!friends.length) {
          friendBar.replaceChildren(el('p', { class: 'note' }, t('pickChatFriend')));
        } else {
          if (!dmTargetUid || !friends.some((f) => f.friendUid === dmTargetUid)) {
            dmTargetUid = friends[0].friendUid;
          }
          friendBar.replaceChildren(...friends.map((f) =>
            btn(f.name, () => { dmTargetUid = f.friendUid; startStream(); }, `tab ${dmTargetUid === f.friendUid ? 'selected' : ''}`)));
        }
      } catch { /* ignore */ }
    } else {
      friendBar.replaceChildren();
    }

    const targetId = channel === 'clan' ? (fb.profile?.clanId || p.clanId || '') : channel === 'dm' ? dmTargetUid : '';
    if ((channel === 'clan' || channel === 'dm') && !targetId) {
      currentMessages = [];
      paintMessages();
      return;
    }

    box.replaceChildren(el('p', { class: 'note' }, t('loading')));
    unsubChat = await subscribeChat(
      { channel, targetId },
      (rows) => {
        currentMessages = rows;
        paintMessages();
      },
      (err) => {
        box.replaceChildren(el('p', { class: 'note err' }, friendlyFirebaseError(err, db.settings.lang)));
      },
    );
  };

  const send = async (extra = {}) => {
    if (sending) return;
    const text = input.value.trim();
    if (!text && !extra.sticker && !extra.heart) return;
    const targetId = channel === 'clan' ? (fb.profile?.clanId || '') : channel === 'dm' ? dmTargetUid : '';
    if (channel === 'clan' && !targetId) return toast(t('evJoinFirst'));
    if (channel === 'dm' && !targetId) return toast(t('pickChatFriend'));

    sending = true;
    try {
      await sendChatMessage({ channel, targetId, text, sticker: extra.sticker || '', heart: !!extra.heart });
      input.value = '';
      sound.play(extra.heart ? 'create' : 'click');
    } catch (e) {
      toast(friendlyFirebaseError(e, db.settings.lang));
    } finally {
      sending = false;
    }
  };

  const stickerPanel = () => {
    stickers.classList.toggle('open', stickerOpen);
    if (!stickerOpen) return;
    stickers.replaceChildren(...EMOJIS.map((name) => el('button', {
      class: 'sticker',
      type: 'button',
      'aria-label': name,
      onclick: () => { send({ sticker: name }); stickerOpen = false; stickers.classList.remove('open'); },
    }, el('img', { src: emojiArt(name), alt: '', loading: 'lazy' }))));
    stickers.scrollTop = 0;
  };

  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
  const composer = el('div', { class: 'chat-composer' },
    el('button', { class: 'chat-tool', type: 'button', 'aria-label': t('emoji'), onclick: () => { stickerOpen = !stickerOpen; stickerPanel(); } }, '😊'),
    input,
    el('button', { class: 'chat-tool send', type: 'button', 'aria-label': t('send'), onclick: () => send() }, '➤'),
    el('button', { class: 'chat-tool heart', type: 'button', 'aria-label': t('shareHeart'), onclick: () => send({ heart: true }) }, '❤'));

  startStream();
  return el('div', { class: 'chat-body' }, tabsRow, friendBar, box, stickers, composer);
}

export function postClanSystem() {
  // نظام الرسائل التلقائية المحلية معطّل؛ رسائل الكلان حقيقية من Firestore فقط
}
