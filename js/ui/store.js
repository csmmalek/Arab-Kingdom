// الحفظ المحلي (localStorage). لا يوجد خادم: كل البيانات على هذا الجهاز.
import { CONFIG } from '../config/game.js';
import { SOUNDS } from '../config/sounds.js';

const KEY = 'arab-kingdom-v1';
export const logs = [];
export function log(msg) { logs.push(`${new Date().toISOString().slice(11, 19)} ${msg}`); if (logs.length > 300) logs.shift(); }
window.addEventListener('error', (e) => log(`ERROR ${e.message}`));
window.addEventListener('unhandledrejection', (e) => log(`PROMISE ${e.reason}`));

const uid = () => 'P-' + Math.random().toString(36).slice(2, 8).toUpperCase();
const player = (name, extra = {}) => ({ id: uid(), name, email: '', coins: CONFIG.startCoins, stars: 0, level: 1, lives: CONFIG.maxLives, lifeAt: 0, boosters: { ...CONFIG.startBoosters }, helped: 0, demo: false, ...extra });
const bot = (name, avatar, stars, level, helped, role) => player(name, { demo: true, avatar, stars, level, helped, role });

function fresh() {
  const me = player('Player', { avatar: 3, role: 'member' });
  const players = [me,
    bot('Sir Frost', 0, 385, 245, 142, 'leader'), bot('Snowstorm', 1, 340, 201, 118, 'co'),
    bot('IceQueen', 2, 301, 188, 95, 'member'), bot('Blizzard99', 3, 255, 150, 84, 'member'), bot('GlacierRun', 4, 190, 121, 62, 'member')];
  return {
    meId: me.id, players,
    clans: [{ id: 'C-1', name: 'ICE GUARDIANS', score: 52400, rank: 1, members: players.map((p) => p.id), joined: true },
            { id: 'C-2', name: 'SNOW LIONS', score: 41250, rank: 2, members: [], joined: false },
            { id: 'C-3', name: 'FROST FALCONS', score: 30900, rank: 3, members: [], joined: false }],
    friends: [], reports: [], bans: [], punishLog: [],
    settings: { music: true, sfx: true, vibration: true, notifications: false, lang: 'ar' },
    overrides: { config: {}, sounds: {}, levels: {} },
    claimedGift: '',
  };
}

export let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
if (!db || !db.players?.length) db = fresh();

export function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { log('save failed ' + e.message); } }
export function importData(json) {
  const d = JSON.parse(json);
  if (!Array.isArray(d.players) || !d.players.some((p) => p.id === d.meId) || !d.settings || !d.overrides) throw new Error('invalid data');
  db = d; save(); applyOverrides();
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
