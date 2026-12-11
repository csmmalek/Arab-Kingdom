// الحفظ المحلي (localStorage). لا يوجد خادم: كل البيانات على هذا الجهاز.
import { CONFIG } from '../config/game.js';
import { SOUNDS } from '../config/sounds.js';

const KEY = 'arab-kingdom-v1';
export const logs = [];
export function log(msg) { logs.push(`${new Date().toISOString().slice(11, 19)} ${msg}`); if (logs.length > 300) logs.shift(); }
window.addEventListener('error', (e) => log(`ERROR ${e.message}`));
window.addEventListener('unhandledrejection', (e) => log(`PROMISE ${e.reason}`));

const uid = () => 'P-' + Math.random().toString(36).slice(2, 8).toUpperCase();
const player = (name, extra = {}) => ({ id: uid(), name, email: '', coins: CONFIG.startCoins, gems: CONFIG.startGems, stars: 0, level: 1, lives: CONFIG.maxLives, lifeAt: 0, boosters: { ...CONFIG.startBoosters }, frames: [], frame: '', helped: 0, demo: false, helpers: { rocket: 2, propeller: 2, light: 1 }, ...extra });
const bot = (name, avatar, stars, level, helped, role, extra = {}) => player(name, { demo: true, avatar, stars, level, helped, role, ...extra });

function fresh() {
  const me = player('Player', { avatar: 3, role: 'member' });
  const players = [me,
    bot('Sir Frost', 0, 385, 245, 142, 'leader', { frame: 'frost_crystal' }), bot('Snowstorm', 1, 340, 201, 118, 'co', { frame: 'sapphire_storm' }),
    bot('IceQueen', 2, 301, 188, 95, 'member', { frame: 'amethyst' }), bot('Blizzard99', 3, 255, 150, 84, 'member', { frame: 'dragon_ember' }), bot('GlacierRun', 4, 190, 121, 62, 'member')];
  return {
    meId: me.id, players,
    clans: [{ id: 'C-1', name: 'ICE GUARDIANS', score: 52400, rank: 1, members: players.map((p) => p.id), joined: true },
            { id: 'C-2', name: 'SNOW LIONS', score: 41250, rank: 2, members: [], joined: false },
            { id: 'C-3', name: 'FROST FALCONS', score: 30900, rank: 3, members: [], joined: false }],
    friends: [], reports: [], bans: [], punishLog: [], orders: [],
    chats: { clan: [], friends: [] }, coop: { date: '', used: 0 }, rescue: { level: 0, count: 0 },
    wheel: { at: 0, spins: 0 },
    settings: {
      music: true, sfx: true, vibration: true, notifications: false, lang: 'ar',
      quality: 'high', anim: 'full', fps: 60, contrast: false, power: false, theme: 'ice',
    },
    overrides: { config: {}, sounds: {}, levels: {} },
    claimedGift: '', finishedAll: false,
    events: { version: '', fetchedAt: 0, configs: [], progress: {}, meta: {}, cheer: { date: '', used: 0 } },
  };
}

export let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
if (!db || !db.players?.length) db = fresh();
migrate(db);

/** يضيف الحقول الجديدة لحفظ قديم دون فقدان التقدم */
export function migrate(d) {
  if (!d || !Array.isArray(d.players)) return d;
  for (const p of d.players) {
    p.gems ??= p.demo ? 0 : CONFIG.startGems;
    p.frames ??= [];
    p.frame ??= '';
    p.helpers = { rocket: 2, propeller: 2, light: 1, ...(p.helpers || {}) };
    p.boosters = { ...CONFIG.startBoosters, ...(p.boosters || {}) };
  }
  d.orders ??= [];
  d.reports ??= [];
  d.bans ??= [];
  d.punishLog ??= [];
  d.friends ??= [];
  d.wheel ??= { at: 0, spins: 0 };
  d.chats ??= { clan: [], friends: [] };
  d.chats.clan ??= []; d.chats.friends ??= [];
  d.coop ??= { date: '', used: 0 };
  d.rescue ??= { level: 0, count: 0 };
  d.finishedAll ??= false;
  d.events ??= { version: '', fetchedAt: 0, configs: [], progress: {}, meta: {}, cheer: { date: '', used: 0 } };
  d.events.version ??= '';
  d.events.fetchedAt ??= 0;
  d.events.configs ??= [];
  d.events.progress ??= {};
  d.events.meta ??= {};
  d.events.cheer ??= { date: '', used: 0 };
  d.settings = {
    music: true, sfx: true, vibration: true, notifications: false, lang: 'ar',
    quality: 'high', anim: 'full', fps: 60, contrast: false, power: false, theme: 'ice',
    ...(d.settings || {}),
  };
  d.overrides ??= { config: {}, sounds: {}, levels: {} };
  return d;
}

export function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { log('save failed ' + e.message); } }
export function importData(json) {
  const d = JSON.parse(json);
  if (!Array.isArray(d.players) || !d.players.some((p) => p.id === d.meId) || !d.settings || !d.overrides) throw new Error('invalid data');
  db = migrate(d); save(); applyOverrides();
}
export function resetAll() { db = fresh(); save(); }

export function applyOverrides() {
  const c = db.overrides.config || {};
  for (const k of Object.keys(c)) CONFIG[k] = typeof c[k] === 'object' ? { ...CONFIG[k], ...c[k] } : c[k];
  Object.assign(SOUNDS, db.overrides.sounds || {});
}
applyOverrides();

export const me = () => db.players.find((p) => p.id === db.meId);

/** تجديد القلوب مع الوقت. يعيد النص المعروض بجانب القلب */
export function refreshLives(p = me()) {
  const step = CONFIG.lifeMinutes * 60000;
  while (p.lives < CONFIG.maxLives && p.lifeAt && Date.now() >= p.lifeAt) { p.lives++; p.lifeAt += step; save(); }
  if (p.lives >= CONFIG.maxLives) { p.lifeAt = 0; return null; }
  if (!p.lifeAt) p.lifeAt = Date.now() + step;
  const s = Math.max(0, Math.round((p.lifeAt - Date.now()) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export function activeBan() {
  const p = me();
  return db.bans.find((b) => b.playerId === p.id && !b.lifted && (!b.until || b.until > Date.now()));
}

/** إنشاء طلب شراء يصل إلى بريد المطور (لا توجد بوابة دفع: الطلب يُسجَّل ويُبلَّغ) */
export function createOrder(pack, buyer = me()) {
  const order = {
    id: 'O-' + Date.now().toString(36).toUpperCase().slice(-5) + Math.random().toString(36).slice(2, 4).toUpperCase(),
    playerId: buyer.id, playerName: buyer.name, email: buyer.email || '', packId: pack.id,
    gems: pack.gems, usd: pack.usd, at: Date.now(), status: 'pending', note: '',
  };
  db.orders.unshift(order);
  save(); log(`order ${order.id} ${order.gems}g $${order.usd}`);
  return order;
}
export const pendingOrders = () => db.orders.filter((o) => o.status === 'pending').length;
export const openReports = () => db.reports.filter((r) => r.status === 'open').length;
