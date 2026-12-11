// ربط أحداث التحالف بخادم Cloudflare: ننسخ حالة الخادم إلى db بنفس الشكل الذي تقرؤه الشاشات
import { SERVER_URL } from '../config/server.js';
import { db, save, me } from './store.js';
import { t } from './i18n.js';
import { postClanSystem } from './chat.js';

const url = () => localStorage.getItem('ak-server') ?? SERVER_URL;
export const enabled = () => !!url();
export const state = () => (db.online ||= { id: '', secret: '', snapshot: null, queue: [], seen: 0 });
export const myId = () => (enabled() ? state().id || db.meId : db.meId);
export let reachable = true;

const MESSAGES = { NOT_ELIGIBLE: 'evLocked', EVENT_ENDED: 'evEndedClaim', CHEER_LIMIT: 'evCheerLimit', NO_CLAN: 'evJoinFirst', OFFLINE: 'srvOffline' };
export const errorText = (e) => t(MESSAGES[e.code] || 'srvError');
const failure = (code, status = 0) => Object.assign(new Error(code), { code, status });

async function http(path, body) {
  const s = state();
  let res;
  try {
    res = await fetch(url() + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(s.id ? { Authorization: `Bearer ${s.id}.${s.secret}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
    });
  } catch { reachable = false; throw failure('OFFLINE'); }
  reachable = true;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw failure(data.error || 'SERVER', res.status);
  return data;
}

let registering = null;
async function ensurePlayer() {
  if (state().id) return;
  registering ||= http('/register', { name: me().name }).then((r) => { Object.assign(state(), r); save(); }).finally(() => { registering = null; });
  await registering;
}

function feedMessage(f) {
  const fill = (key, v) => Object.entries(v).reduce((s, [k, x]) => s.replaceAll(`{${k}}`, x), t(key));
  if (f.kind === 'chest') return postClanSystem(fill('evActivityChest', { name: f.a, tier: f.n }));
  if (f.kind === 'score') return postClanSystem(fill('evActivityScore', { name: f.a, n: f.n }));
  if (f.kind === 'cheer') return postClanSystem(fill('evCheerMsg', { from: f.a, to: f.b }));
  if (f.kind === 'join') return postClanSystem(fill('srvJoined', { name: f.a }));
  if (f.kind === 'share') return postClanSystem('', { title: t('evShareCard'), sub: `${f.a} · ${t(f.b === 'monthly' ? 'evMonthly' : 'evWeekly')}`, points: f.n });
  return null;
}

function mirror(snap) {
  const s = state();
  s.snapshot = snap;
  const clanId = snap.me.clanId;
  db.clans = snap.clans.map((c, i) => ({ id: c.id, name: c.name, score: c.score, size: c.size, rank: i + 1, joined: c.id === clanId, members: c.id === clanId ? snap.members.map((m) => m.id) : [] }));
  db.events.progress = {};
  db.events.meta = {};
  for (const [type, ev] of Object.entries(snap.events)) {
    const claimed = (kind) => snap.claims.filter((c) => c.event_id === ev.id && c.kind === kind).map((c) => c.ref);
    const members = {};
    ev.rows.forEach((r) => {
      members[r.id] = { name: r.name, role: snap.members[0]?.id === r.id ? 'leader' : 'member', points: r.points, tokens: r.tokens, clan_base_points: r.base, claimed_tiers: r.id === s.id ? claimed('tier') : [], pass_claimed: r.id === s.id ? claimed('pass') : [] };
    });
    db.events.progress[`${clanId}_${ev.id}`] = { clan_id: clanId, event_id: ev.id, type, clan_total_points: ev.total, updated_at: snap.now, members };
  }
  for (const f of snap.feed) if (f.id > s.seen) { feedMessage(f); s.seen = f.id; }
  save();
  document.dispatchEvent(new CustomEvent('events:update'));
}

async function call(path, body) {
  await ensurePlayer();
  const snap = await http(path, body);
  mirror(snap);
  return snap;
}
export const refresh = () => call('/state').then(flush);
export const join = (clanId) => call('/clan/join', { clanId });
export const leave = () => call('/clan/leave', {});
export const claim = (eventId, kind, ref) => call('/claim', { eventId, kind, ref });
export const claimRank = () => call('/claim-rank', {});
export const cheer = (to) => call('/cheer', { to });
export const share = (type) => call('/share', { type });

/** نتيجة جولة: تُحفظ في طابور فلا تضيع عند انقطاع الشبكة */
export function sendResult({ won, stars = 0, moves = 0, ice = 0 }) {
  const s = state();
  s.queue.push({ resultId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, won, stars, moves, ice, at: Date.now() });
  s.queue = s.queue.slice(-20);
  save();
  flush();
}

let flushing = false, retry = 0;
export async function flush() {
  const s = state();
  if (flushing || !s.queue.length) return;
  flushing = true;
  try {
    while (s.queue.length) {
      const item = s.queue[0];
      try { await call('/result', item); }
      catch (e) {
        if (e.code === 'OFFLINE' || e.status >= 500 || e.status === 429) throw e;
      }
      s.queue.shift();
      save();
    }
  } catch {
    // الخادم يقبل نتيجة واحدة كل 15 ثانية
    clearTimeout(retry);
    retry = setTimeout(flush, 16000);
  } finally { flushing = false; }
}

export function start() {
  if (!enabled()) return;
  const tick = () => refresh().catch(() => document.dispatchEvent(new CustomEvent('events:update')));
  tick();
  setInterval(() => { if (!document.hidden && document.querySelector('.event-hub, .screen.lobby')) tick(); }, 30000);
}
