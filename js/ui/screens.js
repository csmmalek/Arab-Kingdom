import { CONFIG } from '../config/game.js';
import { DEV_ACCOUNT } from '../config/admin.js';
import { db, save, me, refreshLives, pendingOrders, openReports } from './store.js';
import { sound } from './sound.js';
import { el, img, btn, modal, toast, closeAll } from './dom.js';
import { t } from './i18n.js';
import { startLevel, goalArt } from './game-view.js';
import { generateLevel } from '../core/levels.js';
import { chatBody } from './chat.js';
import { openCoop, coopLeft } from './coop.js';
import { FRAMES, FRAME_MAP } from '../config/frames.js';
import { frameName } from '../config/frames.js';
import { PACKS, usd } from '../core/pricing.js';
import { FREE_MS } from '../core/wheel.js';
import { setPref } from './prefs.js';
import { avatar } from './avatar.js';
import { openWheel } from './wheel.js';
import { eventBadges, openEventHub } from './events.js';
import * as online from './online.js';
import { openAccount, cloudStatus, isCloudAdmin, cloudState, cloudTopPlayers, cloudClans, cloudJoinClan } from './account.js';
import { createOrder } from './store.js';

const stage = () => document.getElementById('stage');
let tab = 'home';
let dev = false; // يبقى في الذاكرة فقط: إعادة فتح الصفحة تتطلب الدخول من جديد

const num = (n) => n.toLocaleString('en-US');
function resource(art, value, id, onPlus) {
  return el('button', { class: `res ${art}`, type: 'button', onclick: () => { sound.play('click'); onPlus?.(); } },
    img(`hud_elements/${art}`, 'bg'), el('span', { id }, value));
}
function musicBtn() {
  const on = db.settings.music;
  return el('button', {
    class: `icon musicbtn ${on ? 'on' : 'off'}`, type: 'button', 'aria-label': t('music'),
    'aria-pressed': String(on), title: t('music'),
    onclick: () => { sound.play('click'); sound.toggleMusic(); refreshMusicBtn(); },
  });
}
function refreshMusicBtn() {
  const on = db.settings.music;
  document.querySelectorAll('.musicbtn').forEach((b) => {
    b.classList.toggle('on', on); b.classList.toggle('off', !on);
    b.setAttribute('aria-pressed', String(on));
  });
}
function topbar() {
  const p = me();
  const timer = refreshLives(p);
  return el('header', { class: 'topbar', dir: 'ltr' },
    resource('bar_heart', timer ? `${p.lives} · ${timer}` : `${p.lives} MAX`, 'lives', () => go('shop')),
    resource('bar_coin', num(p.coins), 'coins', () => go('shop')),
    el('button', { class: 'gem-chip', type: 'button', 'aria-label': t('gems'),
      onclick: () => { sound.play('click'); shopTab = 'gems'; go('shop'); } },
      img('rewards/gems.svg', 'gem-ico'), el('b', {}, num(p.gems ?? 0))),
    musicBtn(),
    btn('', openSettings, 'icon settingsbtn', { 'aria-label': t('settings') }));
}
function navIcon(k) { return k === 'chat' ? 'nav_icons/chat.svg' : `nav_icons/${k}`; }
function navbar() {
  const items = [['shop', CONFIG.flags.shop], ['home', true], ['chat', true], ['leaders', CONFIG.flags.leaderboard], ['clans', CONFIG.flags.clans]];
  return el('nav', { class: 'navbar' }, items.filter(([, on]) => on).map(([k]) =>
    el('button', { class: `nav ${tab === k ? 'selected' : ''}`, type: 'button', 'data-tab': k, onclick: () => { sound.play('click'); go(k); } }, img(navIcon(k), '', t(k)), el('span', {}, t(k)))));
}
export function go(name = tab) {
  tab = name;
  closeAll();
  const body = { home, shop, chat, leaders, clans }[tab]();
  stage().replaceChildren(el('section', { class: `screen lobby ${tab}` }, topbar(), el('main', {}, body), navbar()));
}
function chat() { return [chatBody(() => go('chat'))]; }
setInterval(() => {
  const n = document.getElementById('lives');
  if (n) { const p = me(), timer = refreshLives(p); n.textContent = timer ? `${p.lives} · ${timer}` : `${p.lives} MAX`; }
}, 1000);

const HELPERS = [
  { key: 'rocket', piece: 'rocketH', art: 'match3_gems/rocket' },
  { key: 'propeller', piece: 'propeller', art: 'boosters/propeller' },
  { key: 'light', piece: 'light', art: 'match3_gems/lightball' },
];
const helperName = { rocket: 'rocketPiece', propeller: 'propeller', light: 'lightball' };

function preGame(n) {
  const p = me();
  const level = generateLevel(n, db.overrides.levels?.[n]);
  const picked = new Set();
  const start = () => {
    const pieces = [];
    for (const h of HELPERS) if (picked.has(h.key) && (p.helpers?.[h.key] || 0) > 0) { p.helpers[h.key] -= 1; pieces.push(h.piece); }
    save();
    play(n, { skipPrep: true, startPieces: pieces });
  };
  const cards = HELPERS.map((h) => {
    const have = p.helpers?.[h.key] || 0;
    const card = el('button', { class: `helper ${have ? '' : 'empty'}`, type: 'button', 'aria-label': t(helperName[h.key]),
      onclick: () => {
        if (!have) return toast(t('noHelpers'));
        if (picked.has(h.key)) picked.delete(h.key); else picked.add(h.key);
        card.classList.toggle('picked', picked.has(h.key));
        sound.play('click');
      } },
      img(h.art, 'helper-art', t(helperName[h.key])), el('b', {}, t(helperName[h.key])), el('i', {}, String(have)));
    return card;
  });
  modal(t('prepare'), [
    el('div', { class: 'prep-level' }, `${t('level')} ${n}`),
    el('div', { class: 'prep-goals' }, level.goals.map((g) => el('div', { class: 'prep-goal' }, img(goalArt(g.type), 'goal-ico'), el('b', {}, String(g.count))))),
    el('h3', { class: 'section-title' }, `🧩 ${t('helpers')}`),
    el('div', { class: 'helpers-row' }, cards),
    el('small', { class: 'note' }, t('helperNote')),
    btn(t('start'), start, 'gold'),
    btn(`🤝 ${t('coop')} · ${coopLeft()}/5`, () => { closeAll(); openCoop(n); }, 'blue'),
    btn(t('cancel'), () => closeAll(), 'blue small'),
  ]);
}

export function play(n, opts = {}) {
  const p = me();
  refreshLives(p);
  if (!opts.test && !opts.free && p.lives <= 0) { toast(t('noLives')); return go('shop'); }
  if (!opts.test && !opts.skipPrep) return preGame(n);
  closeAll();
  stage().replaceChildren(startLevel(n, { ...opts, onExit: (next) => (next ? play(next, opts) : go('home')) }));
}

function home() {
  const p = me();
  const today = new Date().toDateString();
  return [
    el('h1', { class: 'brand' }, CONFIG.name),
    el('div', { class: db.finishedAll ? 'level-banner done' : 'level-banner' }, db.finishedAll ? t('comingSoon') : `${t('level')} ${p.level}`),
    el('div', { class: 'castle' }, img('full_screens/lobby_castle', '', CONFIG.name),
      el('button', { class: 'wheel-fab', type: 'button', 'aria-label': t('wheel'), title: t('wheel'),
        onclick: () => { sound.play('click'); openWheel(); } },
        img('ui_icons/wheel.svg', 'wheel-art'),
        Date.now() - (db.wheel?.at || 0) >= FREE_MS ? el('i', { class: 'dot' }) : null),
      eventBadges()),
    el('div', { class: 'play-row' },
      btn(img('ui_icons/gift', '', t('gift')), () => modal(t('gift'), [img('ui_icons/gift', 'hero'),
        db.claimedGift === today ? el('p', {}, t('claimed')) : btn(`${t('claim')} 🪙 100`, () => { p.coins += 100; db.claimedGift = today; save(); go(); }, 'gold')]), 'round', { 'aria-label': t('gift') }),
      btn([el('b', {}, t('play')), el('small', {}, `${t('level')} ${p.level}`)], () => play(p.level), 'big play'),
      btn(img('ui_icons/trophy', '', t('quests')), () => modal(t('quests'), [[10, 25, 50, 100, 250, 500].map((g) => el('div', { class: 'row' }, el('span', {}, `${t('level')} ${g}`), el('b', {}, p.level > g || (g === 500 && p.level === 500) ? '✓' : `${Math.min(p.level, g)}/${g}`)))]), 'round', { 'aria-label': t('quests') })),
  ];
}

let shopTab = 'boosters';

function orderPack(pack) {
  const p = me();
  const order = createOrder(pack, p);
  sound.play('win');
  modal(t('priceList'), [
    img('rewards/gems.svg', 'hero'),
    el('p', {}, `${num(pack.gems)} ${t('gems')} · ${usd(pack.usd)}`),
    el('p', { class: 'order-id', dir: 'ltr' }, `#${order.id}`),
    el('b', { class: 'ok' }, t('orderSent')),
    el('small', { class: 'note' }, t('orderNote')),
    btn(t('ok'), () => closeAll(), 'gold'),
  ]);
}

function gemShop() {
  return [
    el('h3', { class: 'section-title' }, `💎 ${t('gemsShop')}`),
    el('div', { class: 'pack-grid' }, PACKS.map((pack, i) => el('div', { class: `pack ${pack.gems === 100 ? 'base' : ''}` },
      pack.discount ? el('i', { class: 'badge' }, `${t('discount')} ${pack.discount}%`) : el('i', { class: 'badge base' }, t('priceList')),
      img('rewards/gems.svg', 'pack-art'),
      el('b', { class: 'pack-gems' }, num(pack.gems)),
      el('small', {}, t('gems')),
      el('span', { class: 'pack-price' }, usd(pack.usd)),
      el('small', { class: 'per' }, `${usd(pack.perGem)} ${t('perGem')}`),
      btn(t('order'), () => orderPack(pack), `gold small ${i === PACKS.length - 1 ? 'shine' : ''}`)))),
    el('p', { class: 'note' }, t('orderNote')),
  ];
}

function frameCard(f) {
  const p = me();
  const owned = (p.frames || []).includes(f.id);
  const equipped = p.frame === f.id;
  const action = equipped ? btn('✓ ' + t('equipped'), () => { p.frame = ''; save(); go('shop'); }, 'blue small')
    : owned ? btn(t('equip'), () => { p.frame = f.id; save(); go('shop'); }, 'gold small')
    : btn(`💎 ${f.gems}`, () => {
      if ((p.gems || 0) < f.gems) return toast(t('noGems'));
      p.gems -= f.gems; p.frames.push(f.id); p.frame = f.id; save(); sound.play('create'); toast(t('bought')); go('shop');
    }, 'gold small');
  return el('div', { class: `frame-card ${equipped ? 'equipped' : ''} ${owned ? 'owned' : ''}` },
    avatar({ avatar: p.avatar, frame: f.id, name: f[db.settings.lang === 'en' ? 'en' : 'ar'] }, equipped ? 'equipped' : ''),
    el('strong', {}, f[db.settings.lang === 'en' ? 'en' : 'ar']),
    owned ? el('small', { class: 'owned-tag' }, '✓ ' + t('owned')) : null,
    action);
}

function shop() {
  const p = me();
  const pr = CONFIG.prices;
  const buy = (price, apply) => () => {
    if (p.coins < price) return toast(t('noCoins'));
    p.coins -= price; apply(); save(); toast(t('bought')); go('shop');
  };
  const card = (art, title, price, apply) => el('div', { class: 'row card' }, img(art, 'ico'), el('span', {}, title), btn(`🪙 ${num(price)}`, buy(price, apply), 'gold small'));
  const body = {
    boosters: () => {
      const bundle = Math.round((pr.hammer + pr.arrow + pr.cannon + pr.shuffle) * .75);
      return [
        card('ui_icons/gift', t('bundle'), bundle, () => ['hammer', 'arrow', 'cannon', 'shuffle'].forEach((k) => { p.boosters[k]++; })),
        ['hammer', 'arrow', 'cannon', 'shuffle'].map((k) => card(`boosters/${k}`, `${t(k)} (${p.boosters[k]})`, pr[k], () => { p.boosters[k]++; })),
        card('ui_icons/shield', t('lives'), pr.lives, () => { p.lives = CONFIG.maxLives; p.lifeAt = 0; }),
      ];
    },
    gems: gemShop,
    frames: () => [
      el('h3', { class: 'section-title' }, `🖼 ${t('frames')}`),
      el('div', { class: 'frames-grid' }, FRAMES.map(frameCard)),
      el('p', { class: 'note' }, `${t('frame')}: ${t('equip')} / ✓ ${t('equipped')}`),
    ],
    coins: () => [
      el('h3', { class: 'section-title' }, `🪙 ${t('coinShop')}`),
      el('div', { class: 'row card' }, img('rewards/coin.svg', 'ico'), el('span', {}, `${t('coins')}: ${num(p.coins)}`)),
      CONFIG.coinPacks.map((pack) => el('div', { class: 'row card' }, img('rewards/coin.svg', 'ico wide'),
        el('span', {}, `${num(pack.coins)} ${t('coins')}`),
        btn(`💎 ${pack.gems}`, () => {
          if ((p.gems || 0) < pack.gems) return toast(t('noGems'));
          p.gems -= pack.gems; p.coins += pack.coins; save(); toast(t('bought')); go('shop');
        }, 'gold small'))),
    ],
  }[shopTab];
  return [
    el('h2', { class: 'ribbon' }, `Royal Ice ${t('shop')}`),
    tabs({ boosters: 'boostersTab', gems: 'gemsTab', frames: 'frames', coins: 'coinsTab' }, shopTab, (k) => { shopTab = k; go('shop'); }),
    body(),
  ];
}

function tabs(list, active, pick) {
  const items = Array.isArray(list) ? list.map((k) => [k, k]) : Object.entries(list); // [المفتاح, مفتاح الترجمة]
  return el('div', { class: 'tabs' }, items.map(([k, label]) => btn(t(label), () => pick(k), `tab ${k === active ? 'selected' : ''}`)));
}
let clanTab = 'myTeam';
function memberRow(pl, i, action) {
  return el('div', { class: 'row member' }, el('b', { class: `rank r${i + 1}` }, `#${i + 1}`), avatar(pl),
    el('span', {}, el('strong', {}, pl.name), el('small', {}, `${pl.role === 'leader' ? '👑 Leader · ' : pl.role === 'co' ? 'Co-Leader · ' : ''}${t('helped')}: ${pl.helped}`)), action);
}
function cloudClansBlock() {
  const c = cloudState();
  const box = el('div', { class: 'cloud-board' }, el('h3', {}, `☁️ ${t('cloudClansList')}`));
  if (!c.configured) return el('div');
  if (!c.signedIn) return el('div', { class: 'cloud-board' }, el('p', { class: 'note' }, t('cloudNeedSignIn')), btn(t('cloudSignIn'), () => openAccount(), 'blue small'));
  cloudClans(20).then((rows) => {
    if (!rows.length) { box.append(el('p', { class: 'note' }, t('cloudEmpty') || '—')); return; }
    box.append(...rows.map((cl) => el('div', { class: 'row card' }, img('ui_icons/shield', 'ico'),
      el('span', {}, el('b', {}, cl.name || cl.id), el('small', {}, `👥 ${num(cl.memberCount || (cl.members || []).length)} · ⭐ ${num(cl.score || 0)}`)),
      btn(t('cloudJoinClan'), async () => {
        try { await cloudJoinClan(cl.id); toast('✓ ' + (cl.name || cl.id)); }
        catch (e) { toast(e.message); }
      }, 'gold small'))));
  }).catch((e) => box.append(el('p', { class: 'note err' }, e.message)));
  return box;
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
    body = clan ? [
      el('div', { class: 'clan-flag' }, img('hud_elements/clanflag', 'bg'), el('h2', {}, clan.name), el('p', {}, `${t('members')}: ${members.length}/50 · ${t('score')}: ${num(clan.score)}`)),
      btn(`🏆 ${t('evTitle')}`, () => openEventHub(), 'gold small'),
      el('div', { class: 'clan-actions' },
        btn(`➕ ${t('invite')}`, () => {
          const cand = db.players.find((x) => !clan.members.includes(x.id));
          if (!cand) return toast(t('noInvite'));
          clan.members.push(cand.id); save(); toast(`✓ ${cand.name}`); go('clans');
        }, 'gold small'),
        btn(`🚪 ${t('leaveClan')}`, () => { clan.joined = false; clan.members = clan.members.filter((id) => id !== db.meId); save(); go('clans'); }, 'blue small')),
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
    body = [el('input', { class: 'field', placeholder: t('search'), 'aria-label': t('search'), oninput: (e) => draw(e.target.value) }), list, cloudClansBlock()];
  }
  const live = online.enabled() && clanTab !== 'friends';
  if (live) body = onlineClans(clan);
  return [tabs(['myTeam', 'friends', 'search'], clanTab, (k) => { clanTab = k; go('clans'); }), body, el('p', { class: 'note' }, t(live ? (online.reachable ? 'srvLive' : 'srvOffline') : 'demo'))];
}
function onlineClans(clan) {
  const act = (run) => () => run().then(() => go('clans')).catch((e) => toast(online.errorText(e)));
  const snap = online.state().snapshot;
  if (!snap) return el('p', { class: 'note' }, t(online.reachable ? 'loading' : 'srvOffline'));
  if (clanTab === 'myTeam' && clan) {
    return [
      el('div', { class: 'clan-flag' }, img('hud_elements/clanflag', 'bg'), el('h2', {}, clan.name), el('p', {}, `${t('members')}: ${clan.size}/50 · ${t('score')}: ${num(clan.score)}`)),
      btn(`🏆 ${t('evTitle')}`, () => openEventHub(), 'gold small'),
      btn(`🚪 ${t('leaveClan')}`, act(online.leave), 'blue small'),
      snap.members.map((m, i) => el('div', { class: 'row member' }, el('b', { class: `rank r${i + 1}` }, `#${i + 1}`), avatar({ name: m.name, avatar: i % 5 }), el('span', {}, el('strong', {}, m.name)))),
    ];
  }
  return db.clans.map((c) => el('div', { class: 'row card' }, img('ui_icons/shield', 'ico'),
    el('span', {}, el('b', {}, c.name), el('small', {}, `👥 ${num(c.size)} · ⭐ ${num(c.score)}`)),
    c.joined ? el('b', {}, t('joined')) : btn(t('join'), act(() => online.join(c.id).then(() => { clanTab = 'myTeam'; })), 'gold small')));
}
function cloudBoard() {
  const c = cloudState();
  const box = el('div', { class: 'cloud-board' }, el('h3', {}, `☁️ ${t('cloudTop')}`));
  if (!c.configured) return el('div', { class: 'cloud-board' }, el('p', { class: 'note' }, t('cloudNone')));
  if (!c.signedIn) return el('div', { class: 'cloud-board' }, el('p', { class: 'note' }, t('cloudNeedSignIn')), btn(t('cloudSignIn'), () => openAccount(), 'blue small'));
  box.append(el('p', { class: 'note dim' }, '…'));
  cloudTopPlayers(20).then((rows) => {
    box.replaceChildren(el('h3', {}, `☁️ ${t('cloudTop')}`));
    if (!rows.length) { box.append(el('p', { class: 'note' }, t('cloudEmpty'))); return; }
    box.append(...rows.map((r, i) => el('div', { class: 'row card' },
      el('b', {}, `#${i + 1}`), avatar({ name: r.name, avatar: r.avatar ?? 3 }), el('span', {}, r.name), el('b', {}, num(r.stars || 0)))));
  }).catch((e) => box.append(el('p', { class: 'note err' }, e.message)));
  return box;
}

let boardTab = 'players';
function leaders() {
  const list = boardTab === 'players'
    ? [...db.players].sort((a, b) => b.stars - a.stars).map((p) => ({ name: p.name, value: p.stars, avatar: p.avatar }))
    : [...db.clans].sort((a, b) => b.score - a.score).map((c) => ({ name: c.name, value: c.score }));
  const pic = (x) => (x.avatar !== undefined ? avatar(x) : img('ui_icons/shield', 'avatar'));
  return [
    tabs(['players', 'teams'], boardTab, (k) => { boardTab = k; go('leaders'); }),
    el('div', { class: 'podium', dir: 'ltr' }, [1, 0, 2].map((i) => list[i] && el('div', { class: `step p${i + 1}` }, pic(list[i]), el('strong', {}, list[i].name), el('span', {}, `${num(list[i].value)}`), el('b', {}, `#${i + 1}`)))),
    list.slice(3).map((x, i) => el('div', { class: 'row card' }, el('b', {}, `#${i + 4}`), pic(x), el('span', {}, x.name), el('b', {}, num(x.value)))),
    el('p', { class: 'note' }, t('demo')),
    cloudBoard(),
  ];
}

const OPT = {
  quality: [['low', 'low'], ['medium', 'medium'], ['high', 'high']],
  anim: [['off', 'off'], ['reduced', 'reduced'], ['full', 'full']],
  fps: [[30, '30'], [60, '60']],
  theme: [['ice', 'themeIce'], ['royal', 'themeRoyal'], ['night', 'themeNight']],
};

export function openSettings() {
  const s = db.settings, p = me();
  const body = el('div', { class: 'settings' });
  const line = (label, control) => el('div', { class: 'row' }, el('span', {}, label), control);
  const rebuild = () => body.replaceChildren(...sections());

  const toggle = (k) => {
    const b = btn(s[k] ? 'ON' : 'OFF', () => {
      s[k] = !s[k]; save(); sound.syncMusic();
      if (k === 'music') refreshMusicBtn();
      if (k === 'power' || k === 'contrast') { setPref(k, s[k]); rebuild(); return; }
      b.textContent = s[k] ? 'ON' : 'OFF'; b.classList.toggle('on', s[k]);
    }, `toggle ${s[k] ? 'on' : ''}`, { 'aria-label': t(k) });
    return b;
  };
  const seg = (key) => {
    const wrap = el('div', { class: 'seg' });
    const paint = () => OPT[key].forEach(([v], i) => wrap.children[i].classList.toggle('on', String(db.settings[key]) === String(v)));
    OPT[key].forEach(([v, label]) => wrap.append(btn(t(label), () => { setPref(key, v); paint(); if (key === 'theme') go(); }, 'seg-btn', { 'aria-label': t(key) })));
    paint();
    return wrap;
  };

  const adminSlot = el('div', { class: 'row wrap' });
  const sections = () => [
    el('h3', {}, `🔊 ${t('audio')}`),
    line(t('music'), toggle('music')),
    line(t('sfx'), toggle('sfx')),
    line(t('vibration'), toggle('vibration')),
    el('h3', {}, `🎛 ${t('display')}`),
    line(t('quality'), seg('quality')),
    line(t('animations'), seg('anim')),
    line(t('fps'), seg('fps')),
    line(t('theme'), seg('theme')),
    line(t('contrast'), toggle('contrast')),
    line(t('powerSave'), toggle('power')),
    el('h3', {}, `🔔 ${t('notifications')}`),
    line(t('notifications'), toggle('notifications')),
    el('small', { class: 'note' }, t('prefsNote')),
    el('h3', {}, `☁️ ${t('cloudTitleShort')}`),
    (() => { const c = cloudState(); return btn(c.configured ? `☁️ ${t('cloudTitle')} — ${cloudStatus()}` : `☁️ ${t('cloudNone')}`, () => { m.close(); openAccount(); }, 'blue small'); })(),
    adminSlot,
    btn(`${t('language')}: ${s.lang === 'en' ? 'English' : 'العربية'}`, () => { s.lang = s.lang === 'en' ? 'ar' : 'en'; save(); document.documentElement.dir = s.lang === 'en' ? 'ltr' : 'rtl'; go(); openSettings(); }),
    btn(t('support'), () => {
      const area = el('textarea', { class: 'field', rows: 3, 'aria-label': t('reason') });
      const f = modal(t('reason'), [area, btn(t('send'), () => { if (!area.value.trim()) return; db.reports.push({ id: 'R-' + Date.now().toString(36), from: p.id, reason: area.value.trim().slice(0, 500), status: 'open', at: Date.now() }); save(); f.close(); toast('✓'); }, 'gold')]);
    }),
    btn(t('saveProgress'), () => { save(); toast(t('saved')); }),
    btn(p.email ? `${t('logout')} (${p.email})` : t('account'), () => {
      if (p.email) { p.email = ''; dev = false; save(); m.close(); openSettings(); } else signIn(() => { m.close(); openSettings(); });
    }),
    // لا يوجد أي أثر للوحة المطور لغير حساب المطور بعد تحققه
    dev && p.email === DEV_ACCOUNT.email && btn(`🛠 Admin${pendingOrders() + openReports() ? ` · ${pendingOrders() + openReports()}` : ''}`, async () => { const { openAdmin } = await import('./admin.js'); openAdmin(); }, 'gold'),
    el('small', { class: 'note' }, `v${CONFIG.version}`),
  ];

  rebuild();
  const m = modal(t('settings'), body);
  if (!(dev && p.email === DEV_ACCOUNT.email)) {
    isCloudAdmin().then((ok) => {
      if (!ok || adminSlot.childElementCount) return;
      adminSlot.append(btn(`🛠 Admin · ☁️`, async () => { const { openAdmin } = await import('./admin.js'); openAdmin(); }, 'gold'));
    }).catch(() => {});
  }
  return m;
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
