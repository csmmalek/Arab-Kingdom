import { CONFIG } from '../config/game.js';
import { DEV_ACCOUNT } from '../config/admin.js';
import { db, save, me, refreshLives } from './store.js';
import { sound } from './sound.js';
import { el, img, btn, modal, toast, closeAll } from './dom.js';
import { t } from './i18n.js';
import { startLevel } from './game-view.js';

const stage = () => document.getElementById('stage');
let tab = 'home';
let dev = false; // يبقى في الذاكرة فقط: إعادة فتح الصفحة تتطلب الدخول من جديد

const num = (n) => n.toLocaleString('en-US');
function resource(art, value, id, onPlus) {
  return el('button', { class: `res ${art}`, type: 'button', onclick: () => { sound.play('click'); onPlus?.(); } },
    img(`hud_elements/${art}`, 'bg'), el('span', { id }, value));
}
function topbar() {
  const p = me();
  const timer = refreshLives(p);
  return el('header', { class: 'topbar', dir: 'ltr' },
    resource('bar_heart', timer ? `${p.lives} · ${timer}` : `${p.lives} MAX`, 'lives', () => go('shop')),
    resource('bar_coin', num(p.coins), 'coins', () => go('shop')),
    resource('bar_star', num(p.stars), 'stars', () => go('leaders')),
    btn('', openSettings, 'icon settingsbtn', { 'aria-label': t('settings') }));
}
function navbar() {
  const items = [['shop', CONFIG.flags.shop], ['home', true], ['leaders', CONFIG.flags.leaderboard], ['clans', CONFIG.flags.clans]];
  return el('nav', { class: 'navbar' }, items.filter(([, on]) => on).map(([k]) =>
    el('button', { class: `nav ${tab === k ? 'selected' : ''}`, type: 'button', 'data-tab': k, onclick: () => { sound.play('click'); go(k); } }, img(`nav_icons/${k}`, '', t(k)), el('span', {}, t(k)))));
}
export function go(name = tab) {
  tab = name;
  closeAll();
  const body = { home, shop, leaders, clans }[tab]();
  const background = tab === 'home' ? el('video', {
    class: 'home-video', src: 'assets/icy_castle_snowstorm.mp4',
    autoplay: true, loop: true, muted: true, playsinline: true,
    preload: 'metadata', 'aria-hidden': 'true', tabindex: '-1',
    poster: 'assets/full_screens/home.webp',
  }) : null;
  stage().replaceChildren(el('section', { class: `screen lobby ${tab}` }, background, topbar(), el('main', {}, body), navbar()));
  if (background) {
    background.muted = true;
    background.play().catch(() => { /* يبقى الملصق عند منع التشغيل التلقائي */ });
    document.addEventListener('visibilitychange', function resume() {
      if (!background.isConnected) {
        document.removeEventListener('visibilitychange', resume);
        return;
      }
      if (document.hidden) background.pause();
      else background.play().catch(() => {});
    });
  }
}
setInterval(() => {
  const n = document.getElementById('lives');
  if (n) { const p = me(), timer = refreshLives(p); n.textContent = timer ? `${p.lives} · ${timer}` : `${p.lives} MAX`; }
}, 1000);

export function play(n, opts = {}) {
  const p = me();
  refreshLives(p);
  if (!opts.test && p.lives <= 0) { toast(t('noLives')); return go('shop'); }
  closeAll();
  stage().replaceChildren(startLevel(n, { ...opts, onExit: (next) => (next ? play(next, opts) : go('home')) }));
}

function home() {
  const p = me();
  const today = new Date().toDateString();
  return [
    el('h1', { class: 'brand' }, CONFIG.name),
    el('div', { class: 'level-banner' }, `${t('level')} ${p.level}`),
    el('div', { class: 'castle' }, img('full_screens/lobby_castle', '', CONFIG.name)),
    el('div', { class: 'play-row' },
      btn(img('ui_icons/gift', '', t('gift')), () => modal(t('gift'), [img('ui_icons/gift', 'hero'),
        db.claimedGift === today ? el('p', {}, t('claimed')) : btn(`${t('claim')} 🪙 100`, () => { p.coins += 100; db.claimedGift = today; save(); go(); }, 'gold')]), 'round', { 'aria-label': t('gift') }),
      btn([el('b', {}, t('play')), el('small', {}, `${t('level')} ${p.level}`)], () => play(p.level), 'big play'),
      btn(img('ui_icons/trophy', '', t('quests')), () => modal(t('quests'), [[10, 25, 50, 100, 250].map((g) => el('div', { class: 'row' }, el('span', {}, `${t('level')} ${g}`), el('b', {}, p.level > g || (g === 250 && p.level === 250) ? '✓' : `${Math.min(p.level, g)}/${g}`)))]), 'round', { 'aria-label': t('quests') })),
  ];
}

function shop() {
  const p = me();
  const buy = (price, apply) => () => {
    if (p.coins < price) return toast(t('noCoins'));
    p.coins -= price; apply(); save(); toast(t('bought')); go('shop');
  };
  const card = (art, title, price, apply) => el('div', { class: 'row card' }, img(art, 'ico'), el('span', {}, title), btn(`🪙 ${num(price)}`, buy(price, apply), 'gold small'));
  const pr = CONFIG.prices;
  const bundle = Math.round((pr.hammer + pr.arrow + pr.cannon + pr.shuffle) * .75);
  return [
    el('h2', { class: 'ribbon' }, `Royal Ice ${t('shop')}`),
    card('ui_icons/gift', t('bundle'), bundle, () => ['hammer', 'arrow', 'cannon', 'shuffle'].forEach((k) => { p.boosters[k]++; })),
    ['hammer', 'arrow', 'cannon', 'shuffle'].map((k) => card(`boosters/${k}`, `${t(k)} (${p.boosters[k]})`, pr[k], () => { p.boosters[k]++; })),
    card('ui_icons/shield', t('lives'), pr.lives, () => { p.lives = CONFIG.maxLives; p.lifeAt = 0; }),
    [1000, 5000, 12000].map((c) => el('div', { class: 'row card' }, img('hud_elements/bar_coin', 'ico wide'), el('span', {}, `${t('coinPack')} ${num(c)}`), btn(t('soon'), null, 'blue small', { disabled: true }))),
  ];
}

function tabs(list, active, pick) {
  return el('div', { class: 'tabs' }, list.map((k) => btn(t(k), () => pick(k), `tab ${k === active ? 'selected' : ''}`)));
}
let clanTab = 'myTeam';
function memberRow(pl, i, action) {
  return el('div', { class: 'row member' }, el('b', { class: `rank r${i + 1}` }, `#${i + 1}`), img(`hud_elements/avatar${pl.avatar ?? 3}`, 'avatar'),
    el('span', {}, el('strong', {}, pl.name), el('small', {}, `${pl.role === 'leader' ? '👑 Leader · ' : pl.role === 'co' ? 'Co-Leader · ' : ''}${t('helped')}: ${pl.helped}`)), action);
}
function sendLife(pl) {
  const b = btn(`❤ ${t('sendLife')}`, () => { me().helped++; save(); b.disabled = true; b.textContent = t('sent'); }, 'blue small');
  return b;
}
function clans() {
  const clan = db.clans.find((c) => c.joined);
  const byId = (id) => db.players.find((x) => x.id === id);
  let body;
  if (clanTab === 'myTeam') {
    const members = (clan?.members || []).map(byId).filter(Boolean).sort((a, b) => b.helped - a.helped);
    body = clan ? [el('div', { class: 'clan-flag' }, img('hud_elements/clanflag', 'bg'), el('h2', {}, clan.name), el('p', {}, `${t('members')}: ${members.length}/50 · ${t('score')}: ${num(clan.score)}`)),
      members.map((m, i) => memberRow(m, i, m.id === db.meId ? null : sendLife(m)))] : el('p', { class: 'note' }, t('search'));
  } else if (clanTab === 'friends') {
    body = db.players.filter((x) => x.id !== db.meId).map((x, i) => memberRow(x, i,
      db.friends.includes(x.id) ? sendLife(x) : btn(t('add'), () => { db.friends.push(x.id); save(); go('clans'); }, 'blue small')));
  } else {
    const list = el('div');
    const draw = (q = '') => list.replaceChildren(...db.clans.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())).map((c) =>
      el('div', { class: 'row card' }, img('ui_icons/shield', 'ico'), el('span', {}, c.name), c.joined ? el('b', {}, t('joined')) : btn(t('join'), () => {
        db.clans.forEach((x) => { x.joined = x === c; x.members = x.members.filter((id) => id !== db.meId); });
        c.members.push(db.meId); save(); clanTab = 'myTeam'; go('clans');
      }, 'gold small'))));
    draw();
    body = [el('input', { class: 'field', placeholder: t('search'), 'aria-label': t('search'), oninput: (e) => draw(e.target.value) }), list];
  }
  return [tabs(['myTeam', 'friends', 'search'], clanTab, (k) => { clanTab = k; go('clans'); }), body, el('p', { class: 'note' }, t('demo'))];
}
let boardTab = 'players';
function leaders() {
  const list = boardTab === 'players'
    ? [...db.players].sort((a, b) => b.stars - a.stars).map((p) => ({ name: p.name, value: p.stars, avatar: p.avatar }))
    : [...db.clans].sort((a, b) => b.score - a.score).map((c) => ({ name: c.name, value: c.score }));
  const pic = (x) => img(x.avatar !== undefined ? `hud_elements/avatar${x.avatar}` : 'ui_icons/shield', 'avatar');
  return [
    tabs(['players', 'teams'], boardTab, (k) => { boardTab = k; go('leaders'); }),
    el('div', { class: 'podium', dir: 'ltr' }, [1, 0, 2].map((i) => list[i] && el('div', { class: `step p${i + 1}` }, pic(list[i]), el('strong', {}, list[i].name), el('span', {}, `${num(list[i].value)}`), el('b', {}, `#${i + 1}`)))),
    list.slice(3).map((x, i) => el('div', { class: 'row card' }, el('b', {}, `#${i + 4}`), pic(x), el('span', {}, x.name), el('b', {}, num(x.value)))),
    el('p', { class: 'note' }, t('demo')),
  ];
}

export function openSettings() {
  const s = db.settings, p = me();
  const toggle = (k) => {
    const b = btn(s[k] ? 'ON' : 'OFF', () => { s[k] = !s[k]; save(); sound.syncMusic(); b.textContent = s[k] ? 'ON' : 'OFF'; b.classList.toggle('on', s[k]); }, `toggle ${s[k] ? 'on' : ''}`, { 'aria-label': t(k) });
    return el('div', { class: 'row' }, el('span', {}, t(k)), b);
  };
  const inGame = !!document.querySelector('.screen.game');
  const m = modal(t('settings'), [
    ['music', 'sfx', 'vibration', 'notifications'].map(toggle),
    !inGame && btn(`${t('language')}: ${s.lang === 'en' ? 'English' : 'العربية'}`, () => { s.lang = s.lang === 'en' ? 'ar' : 'en'; save(); document.documentElement.dir = s.lang === 'en' ? 'ltr' : 'rtl'; go(); openSettings(); }),
    btn(t('support'), () => {
      const area = el('textarea', { class: 'field', rows: 3, 'aria-label': t('reason') });
      const f = modal(t('reason'), [area, btn(t('send'), () => { if (!area.value.trim()) return; db.reports.push({ id: 'R-' + Date.now().toString(36), from: p.id, reason: area.value.trim().slice(0, 500), status: 'open', at: Date.now() }); save(); f.close(); toast('✓'); }, 'gold')]);
    }),
    btn(t('saveProgress'), () => { save(); toast(t('saved')); }),
    btn(p.email ? `${t('logout')} (${p.email})` : t('account'), () => {
      if (p.email) { p.email = ''; dev = false; save(); m.close(); openSettings(); } else signIn(() => { m.close(); openSettings(); });
    }),
    // لا يوجد أي أثر للوحة المطور لغير حساب المطور بعد تحققه
    dev && p.email === DEV_ACCOUNT.email && btn('🛠 Admin', async () => { const { openAdmin } = await import('./admin.js'); openAdmin(); }, 'gold'),
    el('small', { class: 'note' }, `v${CONFIG.version}`),
  ]);
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function signIn(done) {
  const p = me();
  const name = el('input', { class: 'field', placeholder: t('name'), value: p.name, maxlength: 20, 'aria-label': t('name') });
  const email = el('input', { class: 'field', type: 'email', placeholder: t('email'), dir: 'ltr', 'aria-label': t('email') });
  const extra = el('div');
  let pass = null;
  email.addEventListener('input', () => {
    const isDev = email.value.trim().toLowerCase() === DEV_ACCOUNT.email;
    if (isDev && !pass) { pass = el('input', { class: 'field', type: 'password', placeholder: t('devKey'), dir: 'ltr', 'aria-label': t('devKey') }); extra.append(pass); }
    else if (!isDev) { extra.replaceChildren(); pass = null; }
  });
  const m = modal(t('account'), [name, email, extra, btn(t('ok'), async () => {
    const mail = email.value.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(mail)) return toast(t('badKey'));
    if (mail === DEV_ACCOUNT.email) {
      if (!pass || !globalThis.crypto?.subtle || await sha256(pass.value.trim()) !== DEV_ACCOUNT.keyHash) return toast(t('badKey'));
      dev = true;
    } else dev = false;
    p.email = mail; p.name = name.value.trim() || p.name; save(); m.close(); toast(t('signedIn')); done();
  }, 'gold')]);
}
