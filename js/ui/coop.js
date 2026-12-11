// مساعدة صديق: لعب مشترك على نفس اللوحة (5 مرات يومياً)
import { CONFIG } from '../config/game.js';
import { db, save, me } from './store.js';
import { el, btn, modal, toast } from './dom.js';
import { t } from './i18n.js';
import { avatar } from './avatar.js';

const today = () => new Date().toISOString().slice(0, 10);
const LIMIT = 5;

export function coopLeft() {
  if (db.coop.date !== today()) { db.coop = { date: today(), used: 0 }; save(); }
  return Math.max(0, LIMIT - db.coop.used);
}

export function openCoop(level = 1) {
  const friends = db.players.filter((x) => x.id !== db.meId);
  const left = coopLeft();
  let picked = friends.find((f) => db.friends.includes(f.id)) || friends[0];

  const list = el('div', { class: 'friend-list' });
  const draw = () => {
    list.replaceChildren(...friends.map((f) => el('button', {
      class: `friend-row ${picked?.id === f.id ? 'picked' : ''}`, type: 'button',
      onclick: () => { picked = f; draw(); },
    }, avatar(f, 'friend-avatar'),
      el('span', {}, el('b', {}, f.name), el('small', {}, f.demo ? t('demoFriend') : (f.email || '—'))),
      el('i', { class: 'pick' }, picked?.id === f.id ? '✓' : ''))));
  };
  draw();

  const go = () => {
    if (!left) return toast(t('coopLimit'));
    if (!picked) return toast(t('pickFriend'));
    db.coop.used += 1;
    save();
    m.close();
    import('./screens.js').then(({ play }) => play(level, { ally: picked, skipPrep: true, free: true }));
  };

  const m = modal(t('coop'), [
    el('div', { class: 'coop-head' }, el('b', {}, `🤝 ${t('coopLevel')} ${level}`), el('small', {}, t('coopNote'))),
    el('div', { class: 'coop-left' }, `${t('coopLeft')}: ${left}/${LIMIT}`),
    list,
    btn(t('startWithFriend'), go, 'gold'),
    el('small', { class: 'note' }, t('coopLocalNote')),
  ]);
  return m;
}
