import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handle, EVENTS, cycle } from '../netlify-server/netlify/functions/events.mjs';
import { resolveEvent } from '../js/core/events.js';

// محاكاة Netlify Blobs: كتابة مشروطة بـ etag
function memStore() {
  let doc = null, tag = 0;
  return {
    async getWithMetadata() { await null; return doc && { data: JSON.parse(doc), etag: String(tag) }; },
    async setJSON(_k, value, opt) {
      await null;
      if (opt.onlyIfNew ? doc !== null : opt.onlyIfMatch !== String(tag)) return { modified: false };
      doc = JSON.stringify(value); tag++;
      return { modified: true };
    },
  };
}
async function setup() {
  const store = memStore();
  let clock = Date.UTC(2026, 11, 8, 12);
  const call = async (path, body, who) => {
    const res = await handle(store, new Request(`https://x/api${path}`, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: who ? { Authorization: `Bearer ${who.id}.${who.secret}` } : {} }), clock);
    return { status: res.status, ...(await res.json()) };
  };
  const join = async (name, clanId = 'C-1') => { const who = await call('/register', { name }); if (clanId) await call('/clan/join', { clanId }, who); return who; };
  let n = 0;
  const win = async (who) => { clock += 20000; return call('/result', { resultId: `r${n++}`, won: true, stars: 3, moves: 60, ice: 40 }, who); };
  return { call, join, win };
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

test('الكتابات المتزامنة لا تضيع', async () => {
  const { call, join } = await setup();
  const players = [];
  for (let i = 0; i < 6; i++) players.push(await join(`p${i}`));
  await Promise.all(players.map((p, i) => call('/result', { resultId: `c${i}`, won: true }, p)));
  assert.equal((await call('/state', null, players[0])).events.weekly.total, 6 * 40);
});
