// مساعدة الأصدقاء الحقيقية عبر Firebase (بدون أي بوتات أو لاعبين وهميين)
import { db, save } from './store.js';
import { el, btn, modal, toast, closeAll } from './dom.js';
import { t } from './i18n.js';
import { avatar } from './avatar.js';
import { getFirebaseState } from '../firebase/client.js';
import { listFriends } from '../firebase/social.js';
import { requestClanHelp } from '../firebase/clans.js';
import { friendlyFirebaseError } from '../firebase/errors.js';
import { openAccount } from './account.js';

const today = () => new Date().toISOString().slice(0, 10);
const LIMIT = 5;

export function coopLeft() {
  if (db.coop.date !== today()) { db.coop = { date: today(), used: 0 }; save(); }
  return Math.max(0, LIMIT - db.coop.used);
}

export function openCoop(level = 1) {
  const fb = getFirebaseState();
  if (!fb.configured || !fb.user) {
    toast(t('cloudNeedSignIn'));
    openAccount();
    return null;
  }

  const list = el('div', { class: 'friend-list' }, el('p', { class: 'note dim' }, t('loading')));
  let picked = null;
  let friends = [];

  const draw = () => {
    if (!friends.length) {
      list.replaceChildren(
        el('p', { class: 'note' }, t('empty')),
        btn(t('friends'), () => {
          closeAll();
          import('./screens.js').then(({ go }) => go('clans'));
        }, 'blue small'),
      );
      return;
    }
    list.replaceChildren(...friends.map((f) => el('button', {
      class: `friend-row ${picked?.friendUid === f.friendUid ? 'picked' : ''}`, type: 'button',
      onclick: () => { picked = f; draw(); },
    },
    avatar({ name: f.name, avatar: f.avatar ?? 3 }, 'friend-avatar'),
    el('span', {}, el('b', {}, f.name || f.friendUid)),
    el('i', { class: 'pick' }, picked?.friendUid === f.friendUid ? '✓' : ''))));
  };

  listFriends(50).then((rows) => {
    friends = rows;
    picked = rows[0] || null;
    draw();
  }).catch((err) => {
    list.replaceChildren(el('p', { class: 'note err' }, friendlyFirebaseError(err, db.settings.lang)));
  });

  const m = modal(t('coop'), [
    el('div', { class: 'coop-head' }, el('b', {}, `🤝 ${t('coopLevel')} ${level}`)),
    list,
    btn(t('chat'), () => {
      m.close();
      import('./screens.js').then(({ go }) => go('chat'));
    }, 'gold'),
    fb.profile?.clanId ? btn(`❤ ${t('requestHelp')}`, async (e) => {
      e.currentTarget.disabled = true;
      try {
        await requestClanHelp();
        toast(t('helpRequested'));
        m.close();
      } catch (err) {
        toast(friendlyFirebaseError(err, db.settings.lang));
        e.currentTarget.disabled = false;
      }
    }, 'blue') : null,
  ]);
  return m;
}
