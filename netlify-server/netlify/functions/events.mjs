// Arab-Kingdom clan events API (Netlify Function + Netlify Blobs)
import { createHash, randomUUID } from 'node:crypto';
import { getStore } from '@netlify/blobs';

const DAY = 86400000;
export const EVENTS = {
  weekly: { prefix: 'weekly_frost', tiers: [[500, 50], [1200, 120], [2500, 250], [4500, 450], [7500, 700]], pass: [] },
  monthly: { prefix: 'monthly_winter', tiers: [[1200, 120], [3000, 300], [6000, 600], [12000, 1000], [20000, 1600], [30000, 2200], [45000, 3000], [65000, 4200]], pass: [500, 2000, 6000] },
};
const pad = (n) => String(n).padStart(2, '0');

export function cycle(type, now) {
  const p = EVENTS[type].prefix;
  const d = new Date(now);
  if (type === 'monthly') {
    const y = d.getUTCFullYear(), m = d.getUTCMonth();
    return { id: p + '_' + y + '_' + pad(m + 1), start: Date.UTC(y, m, 1), end: Date.UTC(y, m + 1, 1) };
  }
  const anchor = Date.UTC(2026, 0, 5);
  const start = anchor + Math.floor((now - anchor) / (7 * DAY)) * 7 * DAY;
  const thu = new Date(start + 3 * DAY);
  const y = thu.getUTCFullYear();
  const week = Math.floor((thu.getTime() - Date.UTC(y, 0, 1)) / (7 * DAY)) + 1;
  return { id: p + '_' + y + '_w' + pad(week), start, end: start + 7 * DAY };
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS } });
class Fail extends Error { constructor(code, status = 400) { super(code); this.status = status; } }
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
const sha = (text) => createHash('sha256').update(String(text)).digest('hex');
const CLANS = { 'C-1': 'ICE GUARDIANS', 'C-2': 'SNOW LIONS', 'C-3': 'FROST FALCONS' };
const blank = () => ({ seq: 0, players: {}, progress: {}, claims: {}, results: {}, cheers: {}, feed: {} });
const key = (clan, ev) => clan + '|' + ev;
const size = (s, clan) => Object.values(s.players).filter((p) => p.clan === clan).length;

function post(s, clan, now, kind, a, b = '', n = 0) {
  const list = (s.feed[clan] ||= []);
  list.push({ id: ++s.seq, at: now, kind, a, b, n });
  if (list.length > 20) list.shift();
}

// make sure this player has a row in every live event of the current clan
function enroll(s, id, now) {
  const clan = s.players[id].clan;
  if (!clan) return;
  for (const type in EVENTS) {
    const ev = cycle(type, now).id;
    const pr = (s.progress[key(clan, ev)] ||= { total: 0, at: now, m: {} });
    if (pr.m[id]) continue;
    // anti-hopping: if the player already took part with another clan, lock what this clan reached before
    const hopped = Object.keys(s.progress).some((k) => k.endsWith('|' + ev) && s.progress[k].m[id]);
    pr.m[id] = { points: 0, tokens: 0, base: hopped ? pr.total : 0 };
  }
}

function view(s, id, now) {
  enroll(s, id, now);
  const me = s.players[id];
  const clans = Object.entries(CLANS).map(([cid, name]) => ({ id: cid, name, size: size(s, cid), score: Object.entries(s.progress).filter(([k]) => k.startsWith(cid + '|')).reduce((sum, [, p]) => sum + p.total, 0) })).sort((a, b) => b.score - a.score);
  const out = { now, me: { id, name: me.name, clanId: me.clan }, clans, members: [], events: {}, feed: [], claims: s.claims[id] || [] };
  if (!me.clan) return out;
  out.members = Object.entries(s.players).filter(([, p]) => p.clan === me.clan).sort((a, b) => a[1].joined - b[1].joined).map(([pid, p]) => ({ id: pid, name: p.name }));
  out.feed = s.feed[me.clan] || [];
  for (const type in EVENTS) {
    const c = cycle(type, now);
    const pr = s.progress[key(me.clan, c.id)];
    const rows = Object.entries(pr.m).map(([pid, m]) => ({ id: pid, name: s.players[pid].name, ...m })).sort((a, b) => b.points - a.points);
    out.events[type] = { id: c.id, start: c.start, end: c.end, total: pr.total, rows };
  }
  // last month's clan ranking, for the top-clan rewards
  const last = cycle('monthly', cycle('monthly', now).start - 1).id;
  const top = Object.entries(s.progress).filter(([k, p]) => k.endsWith('|' + last) && p.total > 0).sort((a, b) => b[1].total - a[1].total || a[1].at - b[1].at).slice(0, 3).map(([k]) => k.split('|')[0]);
  const rank = top.indexOf(me.clan) + 1;
  if (rank && s.progress[key(me.clan, last)].m[id]?.points > 0) out.rank = { eventId: last, rank };
  return out;
}

const claimed = (s, id, eventId, kind, ref) => (s.claims[id] || []).some((c) => c.event_id === eventId && c.kind === kind && (kind === 'rank' || c.ref === ref));
const addClaim = (s, id, event_id, kind, ref) => (s.claims[id] ||= []).push({ event_id, kind, ref });

const actions = {
  '/clan/join'(s, id, body, now) {
    const me = s.players[id];
    const clan = String(body.clanId || '');
    if (clan === me.clan) return;
    if (!Object.hasOwn(CLANS, clan) || size(s, clan) >= 50) throw new Fail('CLAN_FULL_OR_MISSING');
    me.clan = clan;
    me.joined = now;
    // returning to a clan mid event restarts the personal score and locks reached chests
    for (const type in EVENTS) {
      const pr = s.progress[key(clan, cycle(type, now).id)];
      if (pr?.m[id]) pr.m[id] = { points: 0, tokens: 0, base: pr.total };
    }
    post(s, clan, now, 'join', me.name);
  },
  '/clan/leave'(s, id) {
    s.players[id].clan = null;
  },
  '/result'(s, id, body, now) {
    const me = s.players[id];
    if (!me.clan) throw new Fail('NO_CLAN');
    const rid = String(body.resultId || '').slice(0, 40);
    if (!rid) throw new Fail('BAD_RESULT');
    enroll(s, id, now);
    const won = body.won === true;
    const delta = (won ? 40 + int(body.stars, 3) * 12 + int(body.moves, 60) : 0) + int(body.ice, 40) * 2;
    if (!delta) return;
    const bucket = Math.floor(now / 15000);
    const seen = (s.results[id] ||= { bucket: 0, ids: [] });
    if (seen.bucket === bucket || seen.ids.includes(rid)) throw new Fail('TOO_SOON_OR_DUPLICATE', 429);
    seen.bucket = bucket;
    seen.ids = [...seen.ids, rid].slice(-100);
    const week = cycle('weekly', now).id;
    const had = s.progress[key(me.clan, week)].m[id].points;
    for (const type in EVENTS) {
      const pr = s.progress[key(me.clan, cycle(type, now).id)];
      pr.total += delta;
      pr.at = now;
      pr.m[id].points += delta;
      pr.m[id].tokens += won ? 1 : 0;
    }
    for (const mark of [250, 500, 1000]) if (had < mark && had + delta >= mark) post(s, me.clan, now, 'score', me.name, '', mark);
  },
  '/claim'(s, id, body, now) {
    const me = s.players[id];
    if (!me.clan) throw new Fail('NO_CLAN');
    const type = Object.keys(EVENTS).find((t) => cycle(t, now).id === body.eventId);
    if (!type) throw new Fail('EVENT_ENDED');
    const ref = int(body.ref, 100000);
    const kind = body.kind === 'pass' ? 'pass' : 'tier';
    const tier = kind === 'tier' ? EVENTS[type].tiers[ref - 1] : null;
    if (kind === 'tier' ? !tier : !EVENTS[type].pass.includes(ref)) throw new Fail('BAD_TIER');
    const [target, minimum] = tier || [0, ref];
    const pr = s.progress[key(me.clan, body.eventId)];
    const m = pr?.m[id];
    if (!m || m.points < minimum || pr.total < target || (target && target <= m.base) || claimed(s, id, body.eventId, kind, ref)) throw new Fail('NOT_ELIGIBLE', 409);
    addClaim(s, id, body.eventId, kind, ref);
    if (kind === 'tier') post(s, me.clan, now, 'chest', me.name, '', ref);
  },
  '/claim-rank'(s, id, body, now) {
    const { rank } = view(s, id, now);
    if (!rank || claimed(s, id, rank.eventId, 'rank')) throw new Fail('NOT_ELIGIBLE', 409);
    addClaim(s, id, rank.eventId, 'rank', rank.rank);
  },
  '/cheer'(s, id, body, now) {
    const me = s.players[id];
    const to = String(body.to || '');
    if (!me.clan || to === id || !Object.hasOwn(s.players, to) || s.players[to].clan !== me.clan) throw new Fail('BAD_MEMBER');
    const day = new Date(now).toISOString().slice(0, 10);
    const used = s.cheers[id]?.day === day ? s.cheers[id].n : 0;
    if (used >= 5) throw new Fail('CHEER_LIMIT', 429);
    s.cheers[id] = { day, n: used + 1 };
    post(s, me.clan, now, 'cheer', me.name, s.players[to].name);
  },
  '/share'(s, id, body, now) {
    const me = s.players[id];
    if (!me.clan) throw new Fail('NO_CLAN');
    const type = body.type === 'monthly' ? 'monthly' : 'weekly';
    const total = s.progress[key(me.clan, cycle(type, now).id)]?.total || 0;
    if (!(s.feed[me.clan] || []).some((f) => f.kind === 'share' && f.a === me.name && f.at > now - 60000)) post(s, me.clan, now, 'share', me.name, type, total);
  },
};

// the whole game state is one document; a conditional write makes every action atomic
async function transact(store, change) {
  for (let i = 0; i < 12; i++) {
    const found = await store.getWithMetadata('state', { type: 'json' });
    const state = found?.data || blank();
    const before = JSON.stringify(state);
    const out = change(state);
    if (JSON.stringify(state) === before) return out;
    const res = await store.setJSON('state', state, found ? { onlyIfMatch: found.etag } : { onlyIfNew: true });
    if (res.modified) return out;
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 80 * (i + 1)));
  }
  throw new Fail('BUSY', 503);
}

export async function handle(store, request, now = Date.now()) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const path = new URL(request.url).pathname.replace(/^\/api/, '');
  try {
    if (path === '/health') return reply({ ok: true, now });
    const body = (request.method === 'POST' ? await request.json().catch(() => null) : null) || {};
    if (path === '/register' && request.method === 'POST') {
      const id = 'P-' + randomUUID().slice(0, 8);
      const secret = randomUUID();
      const name = String(body.name || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 20) || 'Player';
      await transact(store, (s) => { s.players[id] = { h: sha(secret), name, clan: null, joined: 0 }; });
      return reply({ id, secret });
    }
    const [id, secret] = (request.headers.get('Authorization') || '').replace('Bearer ', '').split('.');
    const action = request.method === 'POST' && Object.hasOwn(actions, path) ? actions[path] : null;
    return reply(await transact(store, (s) => {
      if (!id || !secret || !Object.hasOwn(s.players, id) || s.players[id].h !== sha(secret)) throw new Fail('UNAUTHORIZED', 401);
      if (path !== '/state') {
        if (!action) throw new Fail('NOT_FOUND', 404);
        action(s, id, body, now);
      }
      return view(s, id, now);
    }));
  } catch (e) {
    if (e instanceof Fail) return reply({ error: e.message }, e.status);
    console.log(String(e));
    return reply({ error: 'SERVER' }, 500);
  }
}

export default (request) => handle(getStore({ name: 'events', consistency: 'strong' }), request);

export const config = { path: '/api/*' };
