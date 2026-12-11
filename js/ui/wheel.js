// عجلة الحظ الملكية — عرض + حركة دوران واقعية + تطبيق الجوائز
import { CONFIG } from '../config/game.js';
import { db, save, me, log } from './store.js';
import { sound } from './sound.js';
import { el, img, btn, modal, toast } from './dom.js';
import { t } from './i18n.js';
import { PRIZES, pickPrize, landedIndex, applyPrize, FREE_MS } from '../core/wheel.js';

const COLORS = ['#0E4E86', '#38BDF8', '#134074', '#7DD3FC', '#0B2545', '#2E9BDA', '#0E3E6E', '#5FC8F5'];
const ICON = { coins: 'rewards/coin.svg', gems: 'rewards/gems.svg', lives: 'hud_elements/bar_heart', booster: 'boosters/hammer' };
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
  let spinning = false, rotation = 0;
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
  const stage = el('div', { class: 'wheel-stage' }, wheel, pointer);

  const status = el('div', { class: 'wheel-status' });
  let spinBtn;
  const result = el('div', { class: 'wheel-result' });

  function freeLeft() { return Math.max(0, (db.wheel.at || 0) + FREE_MS - Date.now()); }
  function paint() {
    const left = freeLeft();
    status.textContent = left ? `${t('nextFree')} ${clock(left)}` : t('freeReady');
    status.classList.toggle('ready', !left);
    if (spinBtn) { spinBtn.disabled = spinning; spinBtn.replaceChildren(left ? `${t('spinGems')} 💎 ${CONFIG.extraSpinGems || 15}` : `${t('spin')} ✦`); }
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

  function award(prize) {
    const gain = applyPrize(prize, p, CONFIG.maxLives);
    p.coins += gain.coins;
    p.gems += gain.gems;
    if (gain.booster) p.boosters[gain.booster] = (p.boosters[gain.booster] || 0) + 1;
    if (gain.lives) p.lives = Math.min(CONFIG.maxLives, p.lives + gain.lives);
    save();
    log(`wheel: ${prize.id}`);
    result.replaceChildren(el('b', {}, `${t('won')} ${prizeName(prize)}`));
    result.classList.add('show');
    confetti();
    sound.play(prize.type === 'gems' ? 'create' : 'win');
  }

  function spin(paid = false) {
    if (spinning) return;
    const left = freeLeft();
    if (left === 0) paid = false;              // اللفة المجانية أولاً
    else if (!paid) return;                    // لا لفة مجانية ولم يدفع
    if (paid) {
      if (p.gems < CONFIG.extraSpinGems) return toast(t('noGems'));
      p.gems -= CONFIG.extraSpinGems;
    } else db.wheel.at = Date.now();
    db.wheel.spins = (db.wheel.spins || 0) + 1;
    save();
    spinning = true;
    paint();
    result.classList.remove('show');
    const prize = pickPrize(Math.random());
    const idx = PRIZES.indexOf(prize);
    const jitter = (Math.random() * 2 - 1) * 12;
    const desired = 360 * 5 + (((360 - (idx * 45 + 22.5) - (rotation % 360)) % 360) + 360) % 360 + jitter;
    rotation += desired;
    wheel.style.transition = 'transform 4.6s cubic-bezier(.14,.86,.08,1)';
    wheel.style.transform = `rotate(${rotation}deg)`;
    // نقرات العجلة أثناء الدوران (تُقرأ الزاوية الفعلية كل إطار)
    let last = landedIndex(rotation), raf = 0;
    const tick = () => {
      try {
        const m = new DOMMatrixReadOnly(getComputedStyle(wheel).transform);
        const deg = (Math.atan2(m.b, m.a) * 180) / Math.PI;
        const now = landedIndex(deg);
        if (now !== last) { last = now; sound.play('click'); }
      } catch { /* متصفح بلا DOMMatrix */ }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // transitionend قد لا يصل إن أُغلق النافذة، فنضمن تسليم الجائزة بمؤقّت احتياطي
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      spinning = false;
      award(prize);
      paint();
    };
    wheel.addEventListener('transitionend', finish, { once: true });
    setTimeout(finish, 4900);
  }

  spinBtn = btn(`${t('spin')} ✦`, () => spin(freeLeft() > 0), 'gold spin-btn', { 'aria-label': t('spin') });
  const body = el('div', { class: 'wheel-body' },
    el('div', { class: 'wheel-title' }, el('span', {}, '★'), t('wheel'), el('span', {}, '★')),
    stage, result, status, spinBtn,
    el('p', { class: 'note' }, t('wheelNote')));
  paint();
  const timer = setInterval(paint, 1000);
  return modal(t('wheel'), body, { onClose: () => clearInterval(timer) });
}
