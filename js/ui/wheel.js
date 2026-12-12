// عجلة الحظ الملكية — تنفيذ السحب الموثوق حصرياً عبر Cloud Functions (بدون محاكاة محلية)
import { CONFIG } from '../config/game.js';
import { db, me, log, applyServerProfile } from './store.js';
import { sound } from './sound.js';
import { el, img, btn, modal, toast } from './dom.js';
import { t } from './i18n.js';
import { PRIZES, landedIndex, FREE_MS } from '../core/wheel.js';
import { getFirebaseState } from '../firebase/client.js';
import { spinWheelServer } from '../firebase/economy.js';
import { friendlyFirebaseError } from '../firebase/errors.js';
import { openAccount } from './account.js';

const COLORS = ['#123e58','#b57b3e','#174958','#925a4f','#123e58','#b57b3e','#174958','#744e75'];
const ICON = { coins: 'rewards/coin.svg', gems: 'rewards/gems.svg', lives: 'ui_icons/life-heart.svg', booster: 'boosters/hammer' };
const iconPath = (p) => (p.type === 'booster' ? `boosters/${p.booster}` : ICON[p.type]);
const prizeName = (p) => (p.type === 'coins' ? `${p.amount} ${t('coins')}`
  : p.type === 'gems' ? `${p.amount} ${t('gems')}`
  : p.type === 'booster' ? t(p.booster)
  : `${p.amount} ${t('hearts')}`);

const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export function openWheel() {
  const p = me();
  let spinning = false, rotation = 0, closed = false;
  let spinRaf = 0, finishTimer = 0;
  let activeFinish = null;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wheel = el('div', { class: 'wheel', role: 'img', 'aria-label': t('wheel') });
  wheel.style.background = `conic-gradient(${PRIZES.map((_, i) => `${COLORS[i]} ${i * 45}deg ${(i + 1) * 45}deg`).join(',')})`;
  PRIZES.forEach((prize, i) => {
    wheel.append(el('div', { class: `arm${prize.jackpot ? ' jackpot' : ''}`, style: `transform:rotate(${i * 45 + 22.5}deg)` },
      el('div', { class: 'slot' },
        img(iconPath(prize), 'wheel-ico', prizeName(prize)),
        el('b', {}, prize.label),
        el('small', {}, t(prize.sub)))));
  });
  const pointer = el('div', { class: 'wheel-pointer', 'aria-hidden': 'true' });
  const pins=el('div',{class:'wheel-pins','aria-hidden':'true'},...Array.from({length:24},(_,i)=>el('i',{style:`--pin-angle:${i*15}deg`})));
  const stage = el('div', { class: 'wheel-stage' }, wheel, pins, pointer);

  const status = el('div', { class: 'wheel-status' });
  let spinBtn;
  const result = el('div', { class: 'wheel-result' });

  function lastWheelAt() {
    const fb = getFirebaseState();
    return Number(fb.profile?.lastWheelAt || 0);
  }
  function freeLeft() {
    const fb = getFirebaseState();
    if (!fb.user) return 0;
    const at = lastWheelAt();
    if (at === 0) return 0;
    return Math.max(0, at + FREE_MS - Date.now());
  }
  function paint() {
    const left = freeLeft();
    status.textContent = left ? `${t('nextFree')} ${clock(left)}` : t('freeReady');
    status.classList.toggle('ready', !left);
    if (spinBtn) {
      spinBtn.disabled = spinning;
      spinBtn.replaceChildren(left ? `${t('spinGems')} 💎 ${CONFIG.extraSpinGems || 15}` : `${t('spin')} ✦`);
    }
  }

  function confetti() {
    const box = el('div', { class: 'confetti' });
    stage.append(box);
    for (let i = 0; i < 22; i++) {
      const s = el('i', { style: `--a:${(i / 22) * 360}deg;--d:${28 + Math.random() * 42}%;--t:${.5 + Math.random() * .5}s` });
      box.append(s);
    }
    setTimeout(() => box.remove(), 1400);
  }

  function showWin(prize, serverWallet) {
    if (serverWallet) {
      applyServerProfile({ uid: me().uid, ...serverWallet });
    }
    log(`wheel: ${prize.id}`);
    result.replaceChildren(el('b', {}, `${t('won')} ${prizeName(prize)}`));
    result.classList.add('show');
    confetti();
    sound.play(prize.type === 'gems' ? 'create' : 'win');
  }

  function animateTo(idx, prize, serverWallet, demo=false) {
    if (serverWallet) applyServerProfile({uid: me().uid, ...serverWallet});
    result.classList.remove('show');
    const jitter = (Math.random() * 2 - 1) * 12;
    const desired = 360 * 5 + (((360 - (idx * 45 + 22.5) - (rotation % 360)) % 360) + 360) % 360 + jitter;
    rotation += desired;
    wheel.style.transition = reduced ? 'none' : 'transform 4.6s cubic-bezier(.14,.86,.08,1)';
    wheel.style.transform = `rotate(${rotation}deg)`;

    let last = landedIndex(rotation);
    const tick = () => {
      try {
        const m = new DOMMatrixReadOnly(getComputedStyle(wheel).transform);
        const deg = (Math.atan2(m.b, m.a) * 180) / Math.PI;
        const now = landedIndex(deg);
        if (now !== last) { last = now; sound.play('click');
          if (!reduced) pointer.animate([{rotate:'-14deg'},{rotate:'5deg'},{rotate:'0deg'}],{duration:110,easing:'ease-out'});
        }
      } catch { /* متصفح بلا DOMMatrix */ }
      if (!closed) spinRaf = requestAnimationFrame(tick);
    };
    if (!reduced) spinRaf = requestAnimationFrame(tick);

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(spinRaf);
      clearTimeout(finishTimer);
      wheel.removeEventListener('transitionend', finish);
      activeFinish = null;
      if (closed) return;
      spinning = false;
      if(demo){result.replaceChildren(el('b',{},db.settings.lang==='en'?'Motion preview — no reward or charge':'معاينة حركة — دون جائزة أو خصم'));result.classList.add('show');}
      else showWin(prize, null);
      paint();
    };
    activeFinish = finish;
    wheel.addEventListener('transitionend', finish, { once: true });
    finishTimer = setTimeout(finish, reduced ? 80 : 4900);
  }

  async function spin(paid = false) {
    if (spinning) return;
    const fb = getFirebaseState();
    if (!fb.configured || !fb.user) {
      toast(t('cloudNeedSignIn'));
      openAccount();
      return;
    }

    const left = freeLeft();
    if (left === 0) paid = false;
    else if (!paid) return;

    if (paid && (fb.profile?.gems ?? p.gems) < CONFIG.extraSpinGems) {
      return toast(t('noGems'));
    }

    spinning = true;
    paint();
    try {
      const res = await spinWheelServer(paid);
      // Never apply a delayed response to an account that replaced the requester.
      if (getFirebaseState().user?.uid !== fb.user.uid || me().uid !== p.uid) return;
      // An acknowledged reward must reach the profile even if the dialog was closed.
      if (closed) { if (res.wallet) applyServerProfile({uid: me().uid, ...res.wallet}); return; }
      const idx = Number.isInteger(res.prizeIndex) ? res.prizeIndex : PRIZES.findIndex((x) => x.id === res.prize?.id);
      const prize = PRIZES[idx] || res.prize;
      animateTo(idx >= 0 ? idx : 0, prize, res.wallet);
    } catch (err) {
      spinning = false;
      if (!closed) { paint(); toast(friendlyFirebaseError(err, db.settings.lang)); }
    }
  }

  spinBtn = btn(`${t('spin')} ✦`, () => spin(freeLeft() > 0), 'gold spin-btn', { 'aria-label': t('spin') });
  const body = el('div', { class: 'wheel-body' },
    el('div', { class: 'wheel-title' }, el('span', {}, '★'), t('wheel'), el('span', {}, '★')),
    stage, result, status, spinBtn,
    btn(db.settings.lang==='en'?'Preview motion · no rewards':'جرّب الحركة · دون جوائز',()=>{
      if(spinning||closed)return;spinning=true;paint();animateTo(3,PRIZES[3],null,true);
    },'blue small',{'data-wheel-preview':'true'}),
    el('p', { class: 'note' }, t('wheelNote')));
  paint();
  const timer = setInterval(paint, 1000);
  return modal(t('wheel'), body, { onClose: () => {
    closed = true; clearInterval(timer); clearTimeout(finishTimer); cancelAnimationFrame(spinRaf);
    if (activeFinish) wheel.removeEventListener('transitionend', activeFinish);
  } });
}
