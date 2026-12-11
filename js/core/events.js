// منطق أحداث التحالف الأسبوعية والشهرية (نقي: بلا DOM وبلا تخزين)
// كل التواريخ UTC، وكل الحسابات قابلة للاختبار.

export const DAY_MS = 86400000;
export const pad2 = (n) => String(n).padStart(2, '0');

/** رقم الأسبوع ISO-8601 والسنة الخاصة به */
export function isoWeek(ms) {
  const d = new Date(ms);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(target.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((target.getTime() - yearStart) / DAY_MS + 1) / 7);
  return { year: target.getUTCFullYear(), week };
}

/** دورة الحدث المتكررة (أسبوعية/شهرية) المحيطة باللحظة now */
export function cycleFor(cfg, now = Date.now()) {
  const s = cfg?.schedule;
  if (!s?.anchor_utc) return null;
  const anchor = Date.parse(s.anchor_utc);
  if (!Number.isFinite(anchor)) return null;
  if (s.cycle === 'monthly') {
    const a = new Date(anchor);
    const n = new Date(now);
    const idx = (n.getUTCFullYear() - a.getUTCFullYear()) * 12 + (n.getUTCMonth() - a.getUTCMonth());
    const y = a.getUTCFullYear() + Math.floor((a.getUTCMonth() + idx) / 12);
    const m = ((a.getUTCMonth() + idx) % 12 + 12) % 12;
    const start = Date.UTC(y, m, 1);
    const end = Date.UTC(y, m + 1, 1);
    return { eventId: `${cfg.event_id_prefix}_${y}_${pad2(m + 1)}`, start, end, index: idx };
  }
  if (s.cycle === 'weekly') {
    const span = (Number(s.duration_days) || 7) * DAY_MS;
    const idx = Math.floor((now - anchor) / span);
    const start = anchor + idx * span;
    const end = start + span;
    const { year, week } = isoWeek(start);
    return { eventId: `${cfg.event_id_prefix}_${year}_w${pad2(week)}`, start, end, index: idx };
  }
  return null;
}

/**
 * يحوّل إعداد الحدث إلى نسخة حيّة: المعرّف وبداية/نهاية الدورة والحالة.
 * يدعم نمطين: recurring_utc (دورة دائمة) أو حدثاً صريحاً بـ start_utc/end_utc.
 * @returns {{id:string,start:number,end:number,status:'live'|'upcoming'|'ended',cycle:string|null}}
 */
export function resolveEvent(cfg, now = Date.now()) {
  if (cfg?.schedule) {
    const c = cycleFor(cfg, now);
    if (c) return { id: c.eventId, start: c.start, end: c.end, status: now < c.start ? 'upcoming' : now >= c.end ? 'ended' : 'live', cycle: cfg.schedule.cycle };
  }
  const start = Date.parse(cfg?.start_utc || '');
  const end = Date.parse(cfg?.end_utc || '');
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return { id: cfg?.event_id_prefix || 'event', start: now, end: now + DAY_MS, status: 'live', cycle: null };
  }
  return { id: cfg.event_id || cfg.event_id_prefix || 'event', start, end, status: now < start ? 'upcoming' : now >= end ? 'ended' : 'live', cycle: null };
}

/** DD:HH:MM:SS */
export function formatCountdown(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(t / 86400);
  const h = Math.floor((t % 86400) / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return `${pad2(d)}:${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

/** نص مختصر للأيقونة الدائرية: 3ي 04:12 */
export function shortCountdown(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(t / 86400);
  const h = Math.floor((t % 86400) / 3600);
  const m = Math.floor((t % 3600) / 60);
  return d > 0 ? `${d}d ${pad2(h)}:${pad2(m)}` : `${pad2(h)}:${pad2(m)}:${pad2(t % 60)}`;
}

export const progressKey = (clanId, eventId) => `${clanId}_${eventId}`;

/** سجل عضو جديد داخل تقدم التحالف. clan_base_points = نقاط التحالف لحظة الانضمام (قفل التنقل) */
export function newMember(name, { role = 'member', points = 0, clanBase = 0, now = Date.now(), demo = false } = {}) {
  return { name, role, points, tokens: 0, claimed_tiers: [], pass_claimed: [], joined_at: now, clan_base_points: clanBase, demo };
}

export function emptyProgress(clanId, eventId, now = Date.now()) {
  return { clan_id: clanId, event_id: eventId, clan_total_points: 0, created_at: now, updated_at: now, members: {} };
}

export const findMember = (progress, userId) => progress?.members?.[userId] || null;

/** حالة الصندوق بالنسبة للعضو: claimed | ready | gate | hop | clan */
export function tierState(tier, progress, member) {
  if (!progress || !member) return 'clan';
  if ((member.claimed_tiers || []).includes(tier.tier)) return 'claimed';
  if (progress.clan_total_points < tier.clan_target) return 'clan';
  if (tier.clan_target <= (member.clan_base_points || 0)) return 'hop';
  if ((member.points || 0) < tier.min_personal_points) return 'gate';
  return 'ready';
}

export const claimableTiers = (cfg, progress, member) =>
  (cfg?.milestones || []).filter((t) => tierState(t, progress, member) === 'ready');

/** أول صندوق لم يُفتح بعد (أو الأخير إذا اكتمل المسار) */
export function nextMilestone(cfg, progress) {
  const list = cfg?.milestones || [];
  if (!list.length) return null;
  return list.find((t) => progress.clan_total_points < t.clan_target) || list[list.length - 1];
}

export const progressRatio = (cfg, progress) => {
  const list = cfg?.milestones || [];
  const last = list[list.length - 1]?.clan_target || 1;
  return Math.max(0, Math.min(1, (progress?.clan_total_points || 0) / last));
};

/** نسخة عميقة صغيرة تكفي لكائنات التقدم */
export const cloneProgress = (p) => JSON.parse(JSON.stringify(p));

/**
 * زيادة ذرّية بالمعنى المحلي: تقرأ آخر نسخة وتضيف delta إلى رصيد التحالف والعضو معاً.
 * على خادم حقيقي تُستبدل بـ FieldValue.increment داخل transaction.
 */
export function addPoints(progress, userId, name, delta, now = Date.now(), tokens = 0) {
  const next = cloneProgress(progress);
  if (!next.members[userId]) next.members[userId] = newMember(name, { now });
  const m = next.members[userId];
  m.name = name || m.name;
  m.points += Math.max(0, Math.round(delta));
  m.tokens = (m.tokens || 0) + Math.max(0, tokens | 0);
  next.clan_total_points += Math.max(0, Math.round(delta));
  next.updated_at = now;
  return next;
}

/** فحص إمكانية فتح صندوق (دون تعديل) */
export function canClaimTier(tier, progress, userId, { now = Date.now(), end = Infinity } = {}) {
  const m = findMember(progress, userId);
  if (!m) return { ok: false, reason: 'member' };
  if (now > end) return { ok: false, reason: 'ended' };
  const st = tierState(tier, progress, m);
  if (st === 'claimed') return { ok: false, reason: 'claimed' };
  if (st === 'clan') return { ok: false, reason: 'clan' };
  if (st === 'hop') return { ok: false, reason: 'hop' };
  if (st === 'gate') return { ok: false, reason: 'personal' };
  return { ok: true, reason: 'ready' };
}

/** فتح صندوق بشكل idempotent: يمنع التكرار ويطلب كل الشروط */
export function claimTier(progress, userId, tier, { now = Date.now(), end = Infinity } = {}) {
  const check = canClaimTier(tier, progress, userId, { now, end });
  if (!check.ok) return { ok: false, reason: check.reason };
  const next = cloneProgress(progress);
  next.members[userId].claimed_tiers.push(tier.tier);
  next.updated_at = now;
  return { ok: true, progress: next, rewards: tier.rewards || {} };
}

/** تذكرة الحدث الشخصية (شهرية) */
export function passState(step, member) {
  if (!member) return 'locked';
  if ((member.pass_claimed || []).includes(step.points)) return 'claimed';
  return (member.points || 0) >= step.points ? 'ready' : 'locked';
}

export function claimPass(progress, userId, step, { now = Date.now(), end = Infinity } = {}) {
  const m = findMember(progress, userId);
  if (!m) return { ok: false, reason: 'member' };
  if (now > end) return { ok: false, reason: 'ended' };
  const st = passState(step, m);
  if (st === 'claimed') return { ok: false, reason: 'claimed' };
  if (st === 'locked') return { ok: false, reason: 'personal' };
  const next = cloneProgress(progress);
  next.members[userId].pass_claimed.push(step.points);
  next.updated_at = now;
  return { ok: true, progress: next, rewards: step.rewards || {} };
}

/** نقاط الجولة الواحدة من نتيجة مستوى */
export function pointsForWin(cfg, { stars = 1, moves = 0 } = {}) {
  const p = cfg?.points || { win: 40, per_star: 12, per_move: 1 };
  return Math.round((p.win || 0) + Math.max(0, stars) * (p.per_star || 0) + Math.min(60, Math.max(0, moves)) * (p.per_move || 0));
}

/** وصف موجز للجوائز (للعرض والاختبارات) */
export function rewardList(rewards = {}) {
  const out = [];
  if (rewards.coins) out.push({ kind: 'coins', art: 'hud_elements/bar_coin', value: rewards.coins });
  if (rewards.gems) out.push({ kind: 'gems', art: 'rewards/gems.svg', value: rewards.gems });
  for (const [k, v] of Object.entries(rewards.boosters || {})) out.push({ kind: 'booster', key: k, value: v });
  for (const [k, v] of Object.entries(rewards.helpers || {})) out.push({ kind: 'helper', key: k, value: v });
  if (rewards.avatar_frame) out.push({ kind: 'frame', key: rewards.avatar_frame });
  return out;
}
