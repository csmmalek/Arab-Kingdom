import { restoreCheckpoint } from '../core/checkpoint.js';
import { CONFIG } from '../config/game.js';
import { purchase } from '../core/economy.js';
import { DEV_ACCOUNT } from '../config/admin.js';
import { db, save, me, refreshLives } from './store.js';
import { sound } from './sound.js';
import { el, img, btn, modal, toast, closeAll } from './dom.js';
import { t } from './i18n.js';
import { startLevel } from './game-view.js';
import { scenery, livingKing } from './scenery.js';
import { chatBody } from './chat.js';
import { openHelp } from './help.js';
import { openLocalBackup } from './local-backup.js';
import { openCloud } from './cloud-ui.js';

const stage = () => document.getElementById('stage');
let tab = 'home';
let previousTab = 'home';
let dev = false; // يبقى في الذاكرة فقط: إعادة فتح الصفحة تتطلب الدخول من جديد

const num = (n) => n.toLocaleString('en-US');
function resource(art, value, id, onPlus) {
  return el('button', { class: `res ${art}`, type: 'button', 'aria-label': `${t({ bar_heart: 'lives', bar_coin: 'coinPack', bar_star: 'stars', bar_gem: 'gems' }[art])}: ${value}`, onclick: () => { sound.play('click'); onPlus?.(); } },
    img(`hud_elements/${art === 'bar_gem' ? 'bar_coin' : art}`, 'bg'), art === 'bar_gem' && img('rewards/gems.svg', 'resource-gem'), el('span', { id }, value));
}
function topbar() {
  const p = me();
  const timer = refreshLives(p);
  return el('header', { class: 'topbar', dir: 'ltr' },
    resource('bar_heart', timer ? `${p.lives} · ${timer}` : `${p.lives} MAX`, 'lives', () => go('shop')),
    resource('bar_coin', num(p.coins), 'coins', () => go('shop')),
    resource('bar_gem', num(p.gems ?? 0), 'gems', () => go('shop')),
    btn('', openSettings, 'icon settingsbtn', { 'aria-label': t('settings') }));
}
function navbar() {
  const items = [['shop', CONFIG.flags.shop], ['chat', true], ['home', true], ['leaders', CONFIG.flags.leaderboard], ['clans', CONFIG.flags.clans]].filter(([, on]) => on);
  const index = items.findIndex(([k]) => k === tab);
  const previous = Math.max(0, items.findIndex(([k]) => k === previousTab));
  return el('nav', { class: 'navbar ice-navbar', 'aria-label': t('navigation'),
    style: `--nav-count:${items.length};--nav-from:${previous};--nav-to:${index};--nav-sign:${db.settings.lang === 'en' ? 1 : -1}` },
    el('div', { class: 'nav-slider', 'aria-hidden': 'true' }),
    items.map(([k]) => el('button', {
      class: `nav ${tab === k ? 'selected' : ''}`, type: 'button', 'data-tab': k,
      'aria-current': tab === k ? 'page' : null,
      onclick: () => { if (tab === k) return; sound.play('click'); sound.vibrate(); go(k); },
    }, img(k === 'chat' ? 'nav_icons/chat.svg' : `nav_icons/${k}`, '', ''), el('span', {}, t(k)))));
}
export function go(name = tab) {
  previousTab = tab;
  tab = name;
  closeAll();
  const body = { home, shop, leaders, clans, chat }[tab]();
  stage().replaceChildren(el('section', { class: `screen lobby ${tab}` }, scenery(tab === 'home'), topbar(), el('main', {}, body), navbar()));
}
setInterval(() => {
  const n = document.getElementById('lives');
  if (n) { const p = me(), timer = refreshLives(p); n.textContent = timer ? `${p.lives} · ${timer}` : `${p.lives} MAX`; }
}, 1000);

export function play(n, opts = {}) {
  const p = me();
  refreshLives(p);
  if (!opts.test && !opts.resume && p.lives <= 0) { toast(t('noLives')); return go('shop'); }
  closeAll();
  stage().replaceChildren(startLevel(n, { ...opts, onExit: (next) => (next ? play(next, opts) : go('home')) }));
}

function onlineUnavailable(title) {
  return [el('h2', { class: 'page-title' }, t(title)), el('div', { class: 'empty-state online-unavailable', role: 'status' },
    img('nav_icons/clans', 'hero'), el('p', {}, t('serviceNotReady')), el('p', { class: 'note' }, t('noSimulation')))];
}
function chat() { return CONFIG.flags.socialPreview ? chatBody() : onlineUnavailable('chat'); }

function home() {
  const p = me();
  const today = new Date().toDateString();
  return [
    el('h1', { class: 'brand' }, CONFIG.name),
    restoreCheckpoint(db.activeRound, p.id) && btn(t('resumeRound'), () => play(db.activeRound.level.id, { resume: true }), 'blue resume-round'),
    el('div', { class: 'castle' }, livingKing(t('greetKing'))),
    el('div', { class: 'home-launch' },
      el('div', { class: 'level-banner', 'aria-label': `${t('level')} ${num(p.level)}` },
        el('span', { class: 'level-caption' }, t('level')),
        el('b', { class: 'level-number', dir: 'ltr' }, num(p.level))),
      el('div', { class: 'play-row' },
      btn(img('ui_icons/gift', '', t('gift')), () => modal(t('gift'), [img('ui_icons/gift', 'hero'),
        db.claimedGift === today ? el('p', {}, t('claimed')) : btn(`${t('claim')} 🪙 100`, () => { if (db.claimedGift === today) return; p.coins += 100; db.claimedGift = today; save(); sound.play('reward'); go(); }, 'gold')]), 'round', { 'aria-label': t('gift') }),
      btn(el('b', {}, t('start')), () => play(p.level), 'big play'),
      btn(img('ui_icons/trophy', '', t('quests')), () => modal(t('quests'), [[10, 25, 50, 100, 250].map((g) => el('div', { class: 'row' }, el('span', {}, `${t('level')} ${g}`), el('b', {}, p.level > g || (g === 250 && p.level === 250) ? '✓' : `${Math.min(p.level, g)}/${g}`)))]), 'round', { 'aria-label': t('quests') }))),
  ];
}

function shop() {
  const p = me();
  refreshLives(p);
  const buy = (product) => {
    refreshLives(p);
    const result = purchase(p, product, CONFIG);
    if (result !== 'ok') return toast(t(result === 'full' ? 'livesFull' : result === 'funds' ? 'noCoins' : 'badKey'));
    save(); sound.play('reward'); go('shop'); toast(t('bought'));
  };
  const card = (art, title, price, product, disabled = false) => el('div', { class: 'row card shop-card' },
    img(art, 'ico'), el('span', {}, title),
    btn(disabled ? t('full') : `🪙 ${num(price)}`, () => buy(product), 'gold small', {
      disabled, 'aria-label': `${t('buy')} ${title} · ${num(price)}`,
    }));
  const pr = CONFIG.prices;
  const bundle = Math.round((pr.hammer + pr.arrow + pr.cannon + pr.shuffle) * .75);
  return [
    el('h2', { class: 'page-title' }, t('shop')),
    el('p', { class: 'page-subtitle' }, t('shopHint')),
    card('ui_icons/gift', t('bundle'), bundle, 'bundle'),
    ['hammer', 'arrow', 'cannon', 'shuffle'].map((k) => card(`boosters/${k}`, `${t(k)} (${num(p.boosters[k] || 0)})`, pr[k], k)),
    card('hud_elements/bar_heart', t('lives'), pr.lives, 'lives', p.lives >= CONFIG.maxLives),
    el('h3', { class: 'section-title' }, t('gems')),
    [{ coins: 500, gems: 10 }, { coins: 1500, gems: 25 }, { coins: 4000, gems: 60 }].map((pack) =>
      el('div', { class: 'row card shop-card' }, img('rewards/gems.svg', 'ico'), el('span', {}, `🪙 ${num(pack.coins)}`),
        btn(`💎 ${pack.gems}`, () => {
          const confirm = modal(t('buy'), [el('p', {}, `💎 ${pack.gems} → 🪙 ${num(pack.coins)}`),
            btn(t('ok'), () => {
              if (!confirm.root.isConnected) return;
              if (!Number.isSafeInteger(p.gems) || p.gems < pack.gems) return toast(t('noGems'));
              if (!Number.isSafeInteger(p.coins) || p.coins < 0 || !Number.isSafeInteger(p.coins + pack.coins)) return toast(t('invalidBalance'));
              p.gems -= pack.gems; p.coins += pack.coins; save(); confirm.close(); sound.play('reward'); go('shop');
            }, 'gold')]);
        }, 'gold small'))),

    el('h3', { class: 'section-title' }, t('coinPack')),
    el('p', { class: 'note' }, t('purchasesUnavailable')),
    [1000, 5000, 12000].map((c) => el('div', { class: 'row card shop-card unavailable' }, img('hud_elements/bar_coin', 'ico wide'), el('span', {}, `${t('coinPack')} ${num(c)}`), btn(t('soon'), null, 'blue small', { disabled: true }))),
  ];
}

function tabs(list, active, pick) {
  return el('div', { class: 'tabs' }, list.map((k) => btn(t(k), () => pick(k), `tab ${k === active ? 'selected' : ''}`)));
}
let clanTab = 'myTeam';
function memberRow(pl, i, action) {
  return el('div', { class: 'row member' }, el('b', { class: `rank r${i + 1}` }, `#${i + 1}`), img(`hud_elements/avatar${pl.avatar ?? 3}`, 'avatar'),
    el('span', {}, el('strong', {}, pl.name), el('small', {}, `${pl.role === 'leader' ? `👑 ${t('leader')} · ` : pl.role === 'co' ? `${t('coLeader')} · ` : ''}${t('helped')}: ${pl.helped}`)), action);
}
function sendLife(pl) {
  return btn(`❤ ${t('sendLife')}`, () => toast(t('onlineRequired')), 'blue small', { 'aria-label': `${t('sendLife')} · ${pl.name}`, title: t('onlineRequired') });
}
function clans() {
  if (!CONFIG.flags.socialPreview) return onlineUnavailable('clans');
  const clan = db.clans.find((c) => c.joined);
  const byId = (id) => db.players.find((x) => x.id === id);
  let body;
  if (clanTab === 'myTeam') {
    const members = (clan?.members || []).map(byId).filter(Boolean).sort((a, b) => b.helped - a.helped);
    body = clan ? [el('div', { class: 'clan-flag' }, img('hud_elements/clanflag', 'bg'), el('h2', {}, clan.name), el('p', {}, `${t('members')}: ${members.length}/50 · ${t('score')}: ${num(clan.score)}`)),
      members.map((m, i) => memberRow(m, i, m.id === db.meId ? null : sendLife(m)))] : el('div', { class: 'empty-state' }, el('p', {}, t('noClan')), btn(t('search'), () => { clanTab = 'search'; go('clans'); }, 'gold'));
  } else if (clanTab === 'clanChat') {
    body = clan ? chatBody(clan.id) : el('p', { class: 'empty-state' }, t('noClan'));
  } else if (clanTab === 'friends') {
    body = db.players.filter((x) => x.id !== db.meId).map((x, i) => memberRow(x, i,
      db.friends.includes(x.id) ? sendLife(x) : btn(t('add'), () => { db.friends.push(x.id); save(); go('clans'); }, 'blue small')));
  } else {
    const list = el('div');
    const draw = (q = '') => {
      const found = db.clans.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase()));
      list.replaceChildren(...(found.length ? found.map((c) =>
      el('div', { class: 'row card' }, img('ui_icons/shield', 'ico'), el('span', {}, c.name), c.joined ? el('b', {}, t('joined')) : btn(t('join'), () => {
        if (c.members.length >= 50) return toast(t('clanFull'));
        db.clans.forEach((x) => { x.joined = x === c; x.members = x.members.filter((id) => id !== db.meId); });
        c.members.push(db.meId); save(); clanTab = 'myTeam'; go('clans');
      }, 'gold small'))) : [el('p', { class: 'empty-state', role: 'status' }, t('noResults'))]));
    };
    draw();
    body = [el('input', { class: 'field', placeholder: t('search'), 'aria-label': t('search'), oninput: (e) => draw(e.target.value) }), list];
  }
  return [el('h2', { class: 'page-title' }, t('clans')), el('p', { class: 'demo-notice' }, t('demo')), tabs(['myTeam', 'clanChat', 'friends', 'search'], clanTab, (k) => { clanTab = k; go('clans'); }), body, el('p', { class: 'note' }, t('demo'))];
}
let boardTab = 'players';
function leaders() {
  if (!CONFIG.flags.socialPreview) return onlineUnavailable('leaders');
  const list = boardTab === 'players'
    ? [...db.players].sort((a, b) => b.stars - a.stars).map((p) => ({ name: p.name, value: p.stars, avatar: p.avatar }))
    : [...db.clans].sort((a, b) => b.score - a.score).map((c) => ({ name: c.name, value: c.score }));
  const pic = (x) => img(x.avatar !== undefined ? `hud_elements/avatar${x.avatar}` : 'ui_icons/shield', 'avatar');
  return [
    el('h2', { class: 'page-title' }, t('leaders')),
    el('p', { class: 'demo-notice' }, t('demo')),
    tabs(['players', 'teams'], boardTab, (k) => { boardTab = k; go('leaders'); }),
    el('div', { class: 'podium', dir: 'ltr' }, [1, 0, 2].map((i) => list[i] && el('div', { class: `step p${i + 1}` }, pic(list[i]), el('strong', {}, list[i].name), el('span', {}, `${num(list[i].value)}`), el('b', {}, `#${i + 1}`)))),
    list.slice(3).map((x, i) => el('div', { class: 'row card' }, el('b', {}, `#${i + 4}`), pic(x), el('span', {}, x.name), el('b', {}, num(x.value)))),
    el('p', { class: 'note' }, t('demo')),
  ];
}

export function openSettings() {
  const s = db.settings, p = me();
  const toggle = (k) => {
    const b = btn(t(s[k] ? 'enabled' : 'disabled'), () => { s[k] = !s[k]; save(); sound.syncMusic(); b.textContent = t(s[k] ? 'enabled' : 'disabled'); b.classList.toggle('on', s[k]); b.setAttribute('aria-checked', String(s[k])); }, `toggle ${s[k] ? 'on' : ''}`, { 'aria-label': t(k), role: 'switch', 'aria-checked': String(s[k]) });
    return el('div', { class: 'row' }, el('span', {}, t(k)), b);
  };
  const inGame = !!document.querySelector('.screen.game');
  const m = modal(t('settings'), [
    ['music', 'sfx', 'vibration'].map(toggle),
    el('div', { class: 'row' }, el('span', {}, t('notifications')), el('small', {}, t('soon'))),
    !inGame && btn(`${t('language')}: ${s.lang === 'en' ? 'English' : 'العربية'}`, () => { s.lang = s.lang === 'en' ? 'ar' : 'en'; save(); document.documentElement.lang = s.lang; document.documentElement.dir = s.lang === 'en' ? 'ltr' : 'rtl'; go(); openSettings(); }),
    btn(t('support'), () => {
      const area = el('textarea', { class: 'field', rows: 3, 'aria-label': t('reason') });
      const f = modal(t('reason'), [el('p', { class: 'note' }, t('localReport')), area, btn(t('send'), () => { if (!area.value.trim()) return; db.reports.push({ id: 'R-' + Date.now().toString(36), from: p.id, reason: area.value.trim().slice(0, 500), status: 'open', at: Date.now() }); save(); f.close(); toast(t('reportSaved')); }, 'gold')]);
    }),
    btn(t('howToPlay'), openHelp, 'blue'),
    btn(t('saveProgress'), () => { save(); toast(t('saved')); }),
    !inGame && btn(t('localBackup'), () => openLocalBackup(() => go()), 'blue'),
    !inGame && btn(t('cloudAccount'), () => openCloud(() => go()), 'gold'),
    CONFIG.flags.localAccount && btn(p.email ? `${t('logout')} (${p.email})` : t('account'), () => {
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
  const m = modal(t('account'), [el('p', { class: 'note' }, t('localAccount')), name, email, extra, btn(t('ok'), async () => {
    const mail = email.value.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(mail)) return toast(t('badKey'));
    if (mail === DEV_ACCOUNT.email) {
      if (!pass || !globalThis.crypto?.subtle || await sha256(pass.value.trim()) !== DEV_ACCOUNT.keyHash) return toast(t('badKey'));
      dev = true;
    } else dev = false;
    p.email = mail; p.name = name.value.trim() || p.name; save(); m.close(); toast(t('signedIn')); done();
  }, 'gold')]);
}
