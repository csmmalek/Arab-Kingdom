import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker, { EVENTS, cycle } from '../cloudflare/worker.js';
import { resolveEvent } from '../js/core/events.js';

// محاكاة صغيرة لواجهة D1 فوق SQLite الحقيقي
function d1() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../cloudflare/schema.sql', import.meta.url), 'utf8'));
  const stmt = (q, args = []) => ({
    bind: (...a) => stmt(q, a),
    exec: () => sql.prepare(q).run(...(q.includes('?1') ? [Object.fromEntries(args.map((v, i) => [`?${i + 1}`, v]))] : args)),
    async run() { return { meta: { changes: Number(this.exec().changes) } }; },
    async all() { return { results: sql.prepare(q).all(...(q.includes('?1') ? [Object.fromEntries(args.map((v, i) => [`?${i + 1}`, v]))] : args)) }; },
    async first() { return (await this.all()).results[0] ?? null; },
  });
  return {
    sql,
    prepare: (q) => stmt(q),
    async batch(list) { sql.exec('BEGIN'); try { list.forEach((s) => s.exec()); sql.exec('COMMIT'); } catch (e) { sql.exec('ROLLBACK'); throw e; } },
  };
}
async function setup() {
  const env = { DB: d1() };
  const call = async (path, body, who) => {
    const res = await worker.fetch(new Request(`https://x${path}`, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: who ? { Authorization: `Bearer ${who.id}.${who.secret}` } : {} }), env);
    return { status: res.status, ...(await res.json()) };
  };
  const join = async (name, clanId = 'C-1') => { const who = await call('/register', { name }); if (clanId) await call('/clan/join', { clanId }, who); return who; };
  const nextBucket = () => env.DB.sql.exec('UPDATE results SET bucket = bucket - 1000 - rowid');
  let n = 0;
  const win = async (who) => { nextBucket(); return call('/result', { resultId: `r${n++}`, won: true, stars: 3, moves: 60, ice: 40 }, who); };
  return { env, call, join, win };
}

test('دورات الخادم تطابق دورات اللعبة', () => {
  for (const type of ['weekly', 'monthly']) {
    const cfg = JSON.parse(readFileSync(new URL(`../assets/events/${type}.json`, import.meta.url)));
    for (let t = Date.UTC(2026, 0, 6); t < Date.UTC(2029, 0, 1); t += 86400000 * 3) {
      const a = cycle(type, t), b = resolveEvent(cfg, t);
      assert.deepEqual([a.id, a.start, a.end], [b.id, b.start, b.end]);
    }
    assert.deepEqual(EVENTS[type].tiers, cfg.milestones.map((m) => [m.clan_target, m.min_personal_points]));
    assert.deepEqual(EVENTS[type].pass, (cfg.pass || []).map((p) => p.points));
  }
});

test('النقاط مشتركة، والمتطفل لا يفتح، والفتح مرة واحدة', async () => {
  const { call, join, win } = await setup();
  const a = await join('أحمد'), idle = await join('Idle');
  let s;
  for (let i = 0; i < 3; i++) s = await win(a);
  assert.equal(s.events.weekly.total, 3 * 216);
  const id = s.events.weekly.id;
  assert.equal((await call('/claim', { eventId: id, ref: 1 }, idle)).status, 409);
  assert.equal((await call('/claim', { eventId: id, ref: 1 }, a)).status, 200);
  assert.equal((await call('/claim', { eventId: id, ref: 1 }, a)).status, 409);
});

test('منع تكرار النتيجة والإرسال السريع', async () => {
  const { call, join } = await setup();
  const a = await join('A');
  const body = { resultId: 'same', won: true, stars: 1, moves: 0 };
  await call('/result', body, a);
  assert.equal((await call('/result', body, a)).status, 429);
  const s = await call('/result', { ...body, resultId: 'other' }, a);
  assert.equal(s.status, 429);
  assert.equal((await call('/state', null, a)).events.weekly.total, 52);
});

test('تبديل التحالف يقفل الصناديق التي سبق الوصول إليها', async () => {
  const { call, join, win } = await setup();
  const strong = await join('S', 'C-2');
  for (let i = 0; i < 3; i++) await win(strong);
  const hopper = await join('H', 'C-1');
  await win(hopper);
  await call('/clan/join', { clanId: 'C-2' }, hopper);
  const s = await win(hopper);
  assert.equal((await call('/claim', { eventId: s.events.weekly.id, ref: 1 }, hopper)).status, 409);
});

test('الرفض: بلا هوية، بلا تحالف، وحدث منتهٍ', async () => {
  const { call, join } = await setup();
  assert.equal((await call('/state')).status, 401);
  const a = await join('A', null);
  assert.equal((await call('/result', { resultId: '1', won: true }, a)).error, 'NO_CLAN');
  await call('/clan/join', { clanId: 'C-1' }, a);
  assert.equal((await call('/claim', { eventId: 'weekly_frost_2020_w01', ref: 1 }, a)).error, 'EVENT_ENDED');
});
