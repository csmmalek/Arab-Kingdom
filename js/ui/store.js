// تخزين تفضيلات الجهاز وحالة الجلسة الحالية (الأرصدة والتقدم الموثوقان يأتيان من Supabase فقط)
import { CONFIG } from '../config/game.js';
import { SOUNDS } from '../config/sounds.js';

const KEY = 'arab-kingdom-v1';
export const logs = [];
export function log(msg) { logs.push(`${new Date().toISOString().slice(11, 19)} ${msg}`); if (logs.length > 300) logs.shift(); }
window.addEventListener('error', (e) => log(`ERROR ${e.message}`));
window.addEventListener('unhandledrejection', (e) => log(`PROMISE ${e.reason}`));

const uid = () => 'P-' + Math.random().toString(36).slice(2, 8).toUpperCase();
const emptyPlayer = (name = 'Player', extra = {}) => ({
  id: uid(),
  uid: '',
  name,
  email: '',
  coins: CONFIG.startCoins,
  gems: 0,
  stars: 0,
  level: 1,
  lives: CONFIG.maxLives,
  lifeAt: 0,
  boosters: { hammer: 0, arrow: 0, cannon: 0, shuffle: 0 },
  frames: [],
  frame: '',cosmetic:'',playerId:null,bio:'',
  helped: 0,
  helpers: { rocket: 0, propeller: 0, light: 0 },
  clanId: '',
  clanRole: '',
  banned: false,
  banReason: '',
  banUntil: 0,
  lastWheelAt: 0,
  lastDailyGiftDay: '',
  ...extra,
});

function fresh() {
  const p = emptyPlayer('Player', { avatar: 3, role: 'member' });
  return {
    meId: p.id,
    players: [p],
    clans: [],
    friends: [],
    reports: [],
    bans: [],
    punishLog: [],
    orders: [],
    chats: { clan: [], friends: [] },
    coop: { date: '', used: 0 },
    rescue: { level: 0, count: 0 },
    wheel: { at: 0, spins: 0 },
    settings: {
      masterVolume:1,musicVolume:1,sfxVolume:1,
      music: true, sfx: true, vibration: true, notifications: false, lang: 'ar',
      quality: 'high', anim: 'full', fps: 60, contrast: false, power: false, theme: 'ice',
    },
    overrides: { config: {}, sounds: {}, levels: {} },
    claimedGift: '',
    finishedAll: false,
    events: { version: '', fetchedAt: 0, configs: [], progress: {}, meta: {}, cheer: { date: '', used: 0 } },
  };
}

export let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
if (!db || !db.players?.length) db = fresh();
migrate(db);

/** تنظيف الحفظ من أي حسابات/تحالفات وهمية قديمة واستكمال حقول التفضيلات */
export function migrate(d) {
  if (!d || !Array.isArray(d.players)) return d;
  d.players = d.players.filter((p) => !p.demo && p.id === d.meId);
  if (!d.players.length) {
    const p = emptyPlayer('Player', { avatar: 3, role: 'member' });
    d.meId = p.id;
    d.players = [p];
  }
  for (const p of d.players) {
    p.uid ??= '';
    if(!p.uid&&!p.localWelcomeV1){p.coins=CONFIG.startCoins;p.lives=CONFIG.maxLives;p.localWelcomeV1=true;}
    p.gems ??= 0;
    p.coins ??= 0;
    p.lives ??= 0;
    p.frames ??= [];
    p.frame ??= '';
    p.helpers = { rocket: 0, propeller: 0, light: 0, ...(p.helpers || {}) };
    p.boosters = { hammer: 0, arrow: 0, cannon: 0, shuffle: 0, ...(p.boosters || {}) };
  }
  d.clans = [];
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
    masterVolume:1,musicVolume:1,sfxVolume:1,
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

export const me = () => db.players.find((p) => p.id === db.meId) || db.players[0];

/** حساب عدّاد تجديد القلوب دون منح أرصدة وهمية لغير المسجّلين */
export function refreshLives(p = me()) {
  if (!p.uid) return null;
  const step = CONFIG.lifeMinutes * 60000;
  while (p.lives < CONFIG.maxLives && p.lifeAt && Date.now() >= p.lifeAt) { p.lives++; p.lifeAt += step; save(); }
  if (p.lives >= CONFIG.maxLives) { p.lifeAt = 0; return null; }
  if (!p.lifeAt) return null;
  const s = Math.max(0, Math.round((p.lifeAt - Date.now()) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function clearServerProfile() {
  const p = me();
  Object.assign(p, emptyPlayer('Player', { id: p.id, avatar: 3, role: 'member' }));
  db.wheel = { at: 0, spins: 0 };
  db.claimedGift = '';
  save();
  return p;
}

export function applyServerProfile(remote) {
  if (!remote || !remote.uid) return me();
  const p = me();
  p.uid = remote.uid;
  if (remote.name) p.name = remote.name;
  if (remote.avatar !== undefined) p.avatar = Number(remote.avatar) ?? p.avatar;
  if (remote.coins !== undefined) p.coins = Number(remote.coins) || 0;
  if (remote.gems !== undefined) p.gems = Number(remote.gems) || 0;
  if (remote.stars !== undefined) p.stars = Number(remote.stars) || 0;
  if (remote.level !== undefined) p.level = Math.max(1, Number(remote.level) || 1);
  if (remote.lives !== undefined) p.lives = Math.max(0, Number(remote.lives) || 0);
  if (remote.lifeAt !== undefined) p.lifeAt = Number(remote.lifeAt) || 0;
  if (remote.boosters) p.boosters = { hammer: 0, arrow: 0, cannon: 0, shuffle: 0, ...remote.boosters };
  if (remote.helpers) p.helpers = { rocket: 0, propeller: 0, light: 0, ...remote.helpers };
  if (Array.isArray(remote.frames)) p.frames = [...remote.frames];
  if (remote.bio !== undefined) p.bio=remote.bio||'';
  if (remote.cosmetic !== undefined) p.cosmetic=remote.cosmetic||'';
  if (remote.playerId !== undefined) p.playerId=remote.playerId;
  if (remote.frame !== undefined) p.frame = remote.frame || '';
  if (remote.helped !== undefined) p.helped = Number(remote.helped) || 0;
  p.clanId = remote.clanId || '';
  p.clanRole = remote.clanRole || '';
  p.banned = !!remote.banned;
  p.banReason = remote.banReason || '';
  p.banUntil = Number(remote.banUntil) || 0;
  if (remote.lastWheelAt !== undefined) {
    p.lastWheelAt = Number(remote.lastWheelAt) || 0;
    db.wheel.at = p.lastWheelAt;
  }
  if (remote.wheelSpins !== undefined) db.wheel.spins = Number(remote.wheelSpins) || 0;
  if (remote.lastDailyGiftDay) {
    p.lastDailyGiftDay = remote.lastDailyGiftDay;
    if (remote.lastDailyGiftDay === new Date().toISOString().slice(0, 10)) {
      db.claimedGift = new Date().toDateString();
    }
  }
  save();
  return p;
}

export function activeBan() {
  const p = me();
  if (p.banned && (!p.banUntil || p.banUntil > Date.now())) {
    return { playerId: p.uid || p.id, reason: p.banReason || '', until: p.banUntil || 0 };
  }
  return null;
}

export function createOrder() {
  throw new Error('استخدم createGemOrder عبر Supabase');
}
export const pendingOrders = () => 0;
export const openReports = () => 0;
