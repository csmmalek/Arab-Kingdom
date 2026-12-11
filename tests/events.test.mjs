import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DAY_MS, isoWeek, resolveEvent, cycleFor, formatCountdown, emptyProgress, newMember,
  addPoints, tierState, claimTier, canClaimTier, passState, claimPass, nextMilestone, pointsForWin,
} from '../js/core/events.js';
import { DEFAULT_EVENTS, DEFAULT_INDEX } from '../js/config/events-default.js';

const WEEKLY = DEFAULT_EVENTS.find((e) => e.type === 'weekly');
const MONTHLY = DEFAULT_EVENTS.find((e) => e.type === 'monthly');
const read = (f) => JSON.parse(readFileSync(new URL(`../assets/events/${f}`, import.meta.url), 'utf8'));

test('ملفات الأحداث السحابية مطابقة للنسخة المدمجة', () => {
  const index = read('index.json');
  assert.equal(DEFAULT_INDEX.version, index.version);
  assert.equal(DEFAULT_EVENTS.length, index.events.filter((e) => e.enabled !== false).length);
  for (const ev of DEFAULT_EVENTS) {
    const file = read(ev.__file);
    assert.equal(ev.event_id_prefix, file.event_id_prefix);
    assert.equal(ev.milestones.length, file.milestones.length);
    assert.deepEqual(ev.milestones, file.milestones);
  }
});

test('رقم الأسبوع ISO صحيح', () => {
  assert.deepEqual(isoWeek(Date.parse('2026-12-11T10:00:00Z')), { year: 2026, week: 50 });
  assert.deepEqual(isoWeek(Date.parse('2026-01-05T00:00:00Z')), { year: 2026, week: 2 });
});

test('الدورة الأسبوعية تبدأ يوم الاثنين UTC وتتجدد تلقائياً', () => {
  const r = resolveEvent(WEEKLY, Date.parse('2026-12-11T10:00:00Z'));
  assert.equal(r.status, 'live');
  assert.equal(r.id, 'weekly_frost_2026_w50');
  assert.equal(new Date(r.start).getUTCDay(), 1);
  assert.equal(r.start, Date.parse('2026-12-07T00:00:00Z'));
  assert.equal(r.end - r.start, 7 * DAY_MS);
  const next = resolveEvent(WEEKLY, r.end + 1000);
  assert.equal(next.id, 'weekly_frost_2026_w51');
  assert.equal(next.start, r.end);
});

test('الدورة الشهرية تبدأ أول كل شهر UTC', () => {
  const r = resolveEvent(MONTHLY, Date.parse('2026-12-11T10:00:00Z'));
  assert.equal(r.id, 'monthly_winter_2026_12');
  assert.equal(r.start, Date.parse('2026-12-01T00:00:00Z'));
  assert.equal(r.end, Date.parse('2027-01-01T00:00:00Z'));
  const n = cycleFor(MONTHLY, Date.parse('2027-02-03T00:00:00Z'));
  assert.equal(n.eventId, 'monthly_winter_2027_02');
});

test('الأحداث ذات التاريخ الصريح تُحسب بالحالة', () => {
  const cfg = { event_id: 'special_1', start_utc: '2026-12-01T00:00:00Z', end_utc: '2026-12-15T00:00:00Z' };
  assert.equal(resolveEvent(cfg, Date.parse('2026-11-20T00:00:00Z')).status, 'upcoming');
  assert.equal(resolveEvent(cfg, Date.parse('2026-12-10T00:00:00Z')).status, 'live');
  assert.equal(resolveEvent(cfg, Date.parse('2026-12-20T00:00:00Z')).status, 'ended');
  assert.equal(resolveEvent(cfg, Date.parse('2026-12-10T00:00:00Z')).id, 'special_1');
});

test('عدّاد DD:HH:MM:SS', () => {
  assert.equal(formatCountdown(0), '00:00:00:00');
  assert.equal(formatCountdown((2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000), '02:03:04:05');
});

test('الزيادة تتراكم على رصيد التحالف والعضو معاً', () => {
  let p = emptyProgress('C1', 'E1', 1000);
  p = addPoints(p, 'u1', 'Ahmed', 120, 1001, 1);
  assert.equal(p.clan_total_points, 120);
  assert.equal(p.members.u1.points, 120);
  assert.equal(p.members.u1.tokens, 1);
  p = addPoints(p, 'u2', 'Sara', 80, 1002);
  assert.equal(p.clan_total_points, 200);
  assert.equal(p.members.u2.points, 80);
  p = addPoints(p, 'u1', 'Ahmed', 30, 1003);
  assert.equal(p.members.u1.points, 150);
  assert.equal(p.clan_total_points, 230);
});

test('شروط فتح الصندوق: هدف التحالف + الحد الشخصي + مرة واحدة + ضد التنقل', () => {
  const tier = WEEKLY.milestones[0]; // 500 / 50
  const prog = emptyProgress('C1', 'E1');
  prog.members.u1 = newMember('Ahmed', { now: 0 });
  prog.clan_total_points = 400;
  prog.members.u1.points = 60;
  assert.equal(tierState(tier, prog, prog.members.u1), 'clan');
  assert.equal(canClaimTier(tier, prog, 'u1').reason, 'clan');

  prog.clan_total_points = 500;
  assert.equal(tierState(tier, prog, prog.members.u1), 'ready');
  const ok = claimTier(prog, 'u1', tier, { now: 10 });
  assert.equal(ok.ok, true);
  assert.equal(ok.rewards.coins, 300);
  assert.equal(ok.progress.members.u1.claimed_tiers.length, 1);
  assert.equal(claimTier(ok.progress, 'u1', tier, { now: 11 }).reason, 'claimed');

  const poor = emptyProgress('C1', 'E1');
  poor.clan_total_points = 900;
  poor.members.u1 = newMember('Ahmed', { points: 10 });
  assert.equal(canClaimTier(tier, poor, 'u1').reason, 'personal');

  const hopper = emptyProgress('C1', 'E1');
  hopper.clan_total_points = 900;
  hopper.members.u1 = newMember('Ahmed', { points: 200, clanBase: 600 });
  assert.equal(canClaimTier(tier, hopper, 'u1').reason, 'hop');

  assert.equal(canClaimTier(tier, prog, 'u1', { now: 5, end: 4 }).reason, 'ended');
});

test('تذكرة الحدث تُفتح عند نقاطها مرة واحدة', () => {
  const step = MONTHLY.pass[0];
  const prog = emptyProgress('C1', 'E1');
  prog.members.u1 = newMember('Ahmed');
  assert.equal(passState(step, prog.members.u1), 'locked');
  prog.members.u1.points = 500;
  assert.equal(passState(step, prog.members.u1), 'ready');
  const r = claimPass(prog, 'u1', step, { now: 1 });
  assert.equal(r.ok, true);
  assert.equal(r.rewards.gems, 4);
  assert.equal(r.progress.members.u1.pass_claimed[0], 500);
  assert.equal(claimPass(r.progress, 'u1', step, { now: 2 }).reason, 'claimed');
});

test('نقاط الفوز والهدف التالي', () => {
  assert.equal(pointsForWin(WEEKLY, { stars: 3, moves: 20 }), 96);
  assert.equal(pointsForWin(WEEKLY, { stars: 1, moves: 0 }), 52);
  const p = emptyProgress('C1', 'E1');
  p.clan_total_points = 600;
  assert.equal(nextMilestone(WEEKLY, p).tier, 2);
  p.clan_total_points = 999999;
  assert.equal(nextMilestone(WEEKLY, p).tier, 5);
});
