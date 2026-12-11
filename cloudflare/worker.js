// Arab-Kingdom clan events API (Cloudflare Worker + D1)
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
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...CORS } });
const fail = (error, status = 400) => reply({ error }, status);
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// make sure this player has a row in every live event of the current clan
async function enroll(db, me, now) {
  if (!me.clan_id) return;
  const list = [];
  for (const type in EVENTS) {
    const ev = cycle(type, now).id;
    list.push(db.prepare('INSERT OR IGNORE INTO progress (clan_id, event_id, total, updated_at) VALUES (?1, ?2, 0, ?3)').bind(me.clan_id, ev, now));
    // anti-hopping: if the player already took part with another clan, lock what this clan reached before
    list.push(db.prepare('INSERT OR IGNORE INTO members (clan_id, event_id, player_id, base) SELECT ?1, ?2, ?3, CASE WHEN EXISTS (SELECT 1 FROM members WHERE player_id = ?3 AND event_id = ?2) THEN total ELSE 0 END FROM progress WHERE clan_id = ?1 AND event_id = ?2').bind(me.clan_id, ev, me.id));
  }
  await db.batch(list);
}

async function state(db, me, now) {
  await enroll(db, me, now);
  const clans = (await db.prepare('SELECT c.id, c.name, (SELECT COUNT(*) FROM players WHERE clan_id = c.id) AS size, (SELECT COALESCE(SUM(total), 0) FROM progress WHERE clan_id = c.id) AS score FROM clans c ORDER BY score DESC LIMIT 50').all()).results;
  const out = { now, me: { id: me.id, name: me.name, clanId: me.clan_id }, clans, members: [], events: {}, feed: [], claims: [] };
  out.claims = (await db.prepare('SELECT event_id, kind, ref FROM claims WHERE player_id = ?1').bind(me.id).all()).results;
  if (!me.clan_id) return out;
  out.members = (await db.prepare('SELECT id, name FROM players WHERE clan_id = ?1 ORDER BY joined_clan LIMIT 50').bind(me.clan_id).all()).results;
  out.feed = (await db.prepare('SELECT id, at, kind, a, b, n FROM feed WHERE clan_id = ?1 ORDER BY id DESC LIMIT 20').bind(me.clan_id).all()).results.reverse();
  for (const type in EVENTS) {
    const c = cycle(type, now);
    const total = await db.prepare('SELECT total FROM progress WHERE clan_id = ?1 AND event_id = ?2').bind(me.clan_id, c.id).first();
    const rows = (await db.prepare('SELECT m.player_id AS id, p.name, m.points, m.tokens, m.base FROM members m JOIN players p ON p.id = m.player_id WHERE m.clan_id = ?1 AND m.event_id = ?2 ORDER BY m.points DESC').bind(me.clan_id, c.id).all()).results;
    out.events[type] = { id: c.id, start: c.start, end: c.end, total: total?.total || 0, rows };
  }
  // last month's clan ranking, for the top-clan rewards
  const last = cycle('monthly', cycle('monthly', now).start - 1).id;
  const top = (await db.prepare('SELECT clan_id FROM progress WHERE event_id = ?1 AND total > 0 ORDER BY total DESC, updated_at LIMIT 3').bind(last).all()).results;
  const rank = top.findIndex((r) => r.clan_id === me.clan_id) + 1;
  const mine = await db.prepare('SELECT points FROM members WHERE clan_id = ?1 AND event_id = ?2 AND player_id = ?3').bind(me.clan_id, last, me.id).first();
  if (rank && mine?.points > 0) out.rank = { eventId: last, rank };
  return out;
}

const post = (db, clan, kind, a, b = '', n = 0) => db.prepare('INSERT INTO feed (clan_id, at, kind, a, b, n) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(clan, Date.now(), kind, a, b, n).run();

const actions = {
  async '/clan/join'(db, me, body, now) {
    const clan = String(body.clanId || '');
    if (clan !== me.clan_id) {
      const done = await db.prepare('UPDATE players SET clan_id = ?1, joined_clan = ?2 WHERE id = ?3 AND EXISTS (SELECT 1 FROM clans WHERE id = ?1) AND (SELECT COUNT(*) FROM players WHERE clan_id = ?1) < 50').bind(clan, now, me.id).run();
      if (!done.meta.changes) return fail('CLAN_FULL_OR_MISSING');
      // returning to a clan mid event restarts the personal score and locks reached chests
      for (const type in EVENTS) {
        await db.prepare('UPDATE members SET points = 0, tokens = 0, base = (SELECT total FROM progress WHERE clan_id = ?1 AND event_id = ?2) WHERE clan_id = ?1 AND event_id = ?2 AND player_id = ?3').bind(clan, cycle(type, now).id, me.id).run();
      }
      me.clan_id = clan;
      await post(db, clan, 'join', me.name);
    }
    return null;
  },
  async '/clan/leave'(db, me) {
    await db.prepare('UPDATE players SET clan_id = NULL WHERE id = ?1').bind(me.id).run();
    me.clan_id = null;
    return null;
  },
  async '/result'(db, me, body, now) {
    if (!me.clan_id) return fail('NO_CLAN');
    const id = String(body.resultId || '').slice(0, 40);
    if (!id) return fail('BAD_RESULT');
    await enroll(db, me, now);
    const won = body.won === true;
    const delta = (won ? 40 + int(body.stars, 3) * 12 + int(body.moves, 60) : 0) + int(body.ice, 40) * 2;
    if (!delta) return null;
    // one transaction: the results row rejects duplicates and more than one result per 15 seconds
    const list = [db.prepare('INSERT INTO results (player_id, result_id, bucket) VALUES (?1, ?2, ?3)').bind(me.id, id, Math.floor(now / 15000))];
    const before = {};
    for (const type in EVENTS) {
      const ev = cycle(type, now).id;
      before[ev] = (await db.prepare('SELECT points FROM members WHERE clan_id = ?1 AND event_id = ?2 AND player_id = ?3').bind(me.clan_id, ev, me.id).first())?.points || 0;
      list.push(db.prepare('UPDATE progress SET total = total + ?1, updated_at = ?2 WHERE clan_id = ?3 AND event_id = ?4').bind(delta, now, me.clan_id, ev));
      list.push(db.prepare('UPDATE members SET points = points + ?1, tokens = tokens + ?2 WHERE clan_id = ?3 AND event_id = ?4 AND player_id = ?5').bind(delta, won ? 1 : 0, me.clan_id, ev, me.id));
    }
    try { await db.batch(list); } catch (e) { return String(e).includes('UNIQUE') ? fail('TOO_SOON_OR_DUPLICATE', 429) : fail('SERVER', 500); }
    const had = before[cycle('weekly', now).id];
    for (const mark of [250, 500, 1000]) if (had < mark && had + delta >= mark) await post(db, me.clan_id, 'score', me.name, '', mark);
    return null;
  },
  async '/claim'(db, me, body, now) {
    if (!me.clan_id) return fail('NO_CLAN');
    const type = Object.keys(EVENTS).find((t) => cycle(t, now).id === body.eventId);
    if (!type) return fail('EVENT_ENDED');
    const ref = int(body.ref, 100000);
    const kind = body.kind === 'pass' ? 'pass' : 'tier';
    const tier = kind === 'tier' ? EVENTS[type].tiers[ref - 1] : null;
    if (kind === 'tier' ? !tier : !EVENTS[type].pass.includes(ref)) return fail('BAD_TIER');
    const [target, minimum] = tier || [0, ref];
    // all conditions are checked inside the insert, the primary key makes it idempotent
    const done = await db.prepare('INSERT OR IGNORE INTO claims (player_id, event_id, kind, ref, at) SELECT ?1, ?2, ?3, ?4, ?5 FROM members m JOIN progress p ON p.clan_id = m.clan_id AND p.event_id = m.event_id WHERE m.player_id = ?1 AND m.event_id = ?2 AND m.clan_id = ?6 AND m.points >= ?7 AND p.total >= ?8 AND (?8 = 0 OR ?8 > m.base)')
      .bind(me.id, body.eventId, kind, ref, now, me.clan_id, minimum, target).run();
    if (!done.meta.changes) return fail('NOT_ELIGIBLE', 409);
    if (kind === 'tier') await post(db, me.clan_id, 'chest', me.name, '', ref);
    return null;
  },
  async '/claim-rank'(db, me, body, now) {
    const s = await state(db, me, now);
    if (!s.rank) return fail('NOT_ELIGIBLE', 409);
    const done = await db.prepare("INSERT OR IGNORE INTO claims (player_id, event_id, kind, ref, at) VALUES (?1, ?2, 'rank', ?3, ?4)").bind(me.id, s.rank.eventId, s.rank.rank, now).run();
    return done.meta.changes ? null : fail('NOT_ELIGIBLE', 409);
  },
  async '/cheer'(db, me, body, now) {
    const to = await db.prepare('SELECT name FROM players WHERE id = ?1 AND clan_id = ?2 AND id != ?3').bind(String(body.to || ''), me.clan_id, me.id).first();
    if (!to) return fail('BAD_MEMBER');
    const day = new Date(now).toISOString().slice(0, 10);
    const used = (await db.prepare('SELECT COUNT(*) AS n FROM cheers WHERE player_id = ?1 AND day = ?2').bind(me.id, day).first()).n;
    if (used >= 5) return fail('CHEER_LIMIT', 429);
    await db.prepare('INSERT INTO cheers (player_id, day, n) VALUES (?1, ?2, ?3)').bind(me.id, day, used).run();
    await post(db, me.clan_id, 'cheer', me.name, to.name);
    return null;
  },
  async '/share'(db, me, body, now) {
    if (!me.clan_id) return fail('NO_CLAN');
    const type = body.type === 'monthly' ? 'monthly' : 'weekly';
    const row = await db.prepare('SELECT total FROM progress WHERE clan_id = ?1 AND event_id = ?2').bind(me.clan_id, cycle(type, now).id).first();
    const recent = await db.prepare("SELECT 1 AS x FROM feed WHERE clan_id = ?1 AND kind = 'share' AND a = ?2 AND at > ?3").bind(me.clan_id, me.name, now - 60000).first();
    if (!recent) await post(db, me.clan_id, 'share', me.name, type, row?.total || 0);
    return null;
  },
};

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const path = new URL(request.url).pathname;
    const db = env.DB;
    const now = Date.now();
    try {
      if (path === '/health') return reply({ ok: true, now });
      const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
      const clean = (v) => String(v || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 20);
      if (path === '/register' && request.method === 'POST') {
        const id = 'P-' + crypto.randomUUID().slice(0, 8);
        const secret = crypto.randomUUID();
        await db.prepare('INSERT INTO players (id, hash, name) VALUES (?1, ?2, ?3)').bind(id, await sha(secret), clean(body.name) || 'Player').run();
        return reply({ id, secret });
      }
      const [id, secret] = (request.headers.get('Authorization') || '').replace('Bearer ', '').split('.');
      const me = id && secret ? await db.prepare('SELECT id, name, clan_id, hash FROM players WHERE id = ?1').bind(id).first() : null;
      if (!me || me.hash !== (await sha(secret))) return fail('UNAUTHORIZED', 401);
      if (path === '/state') return reply(await state(db, me, now));
      const action = request.method === 'POST' && Object.hasOwn(actions, path) ? actions[path] : null;
      if (!action) return fail('NOT_FOUND', 404);
      return (await action(db, me, body, now)) || reply(await state(db, me, now));
    } catch (e) {
      console.log(String(e));
      return fail('SERVER', 500);
    }
  },
};
