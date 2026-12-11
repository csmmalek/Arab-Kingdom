// أحداث التحالف: تحميل سحابي + تقدم مشترك + صناديق + لوحة مساهمات + دردشة
import { db, save, me } from './store.js';
import { el, img, btn, modal, toast, closeAll } from './dom.js';
import { t } from './i18n.js';
import { sound } from './sound.js';
import { avatar } from './avatar.js';
import { frameArt, frameName } from '../config/frames.js';
import { DEFAULT_EVENTS } from '../config/events-default.js';
import { postClanSystem } from './chat.js';
import * as online from './online.js';
import {
  resolveEvent, progressKey, emptyProgress, newMember, addPoints, tierState, claimTier, canClaimTier,
  passState, claimPass, nextMilestone, progressRatio, pointsForWin, formatCountdown, shortCountdown, rewardList,
} from '../core/events.js';

const INDEX_URL = 'assets/events/index.json';
const num = (n) => Number(n || 0).toLocaleString('en-US');
const today = () => new Date().toISOString().slice(0, 10);
const lang = () => (db.settings.lang === 'en' ? 'en' : 'ar');
const tv = (key, vars = {}) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), t(key));
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

const BOOSTER_ART = { hammer: 'boosters/hammer', arrow: 'boosters/arrow', cannon: 'boosters/cannon', shuffle: 'boosters/shuffle' };
const HELPER_ART = { rocket: 'match3_gems/rocket', propeller: 'boosters/propeller', light: 'match3_gems/lightball' };
const HELPER_NAME = { rocket: 'rocketPiece', propeller: 'propeller', light: 'lightball' };

/* ---------- الإعداد السحابي ---------- */

export function eventConfigs() {
  const cached = db.events?.configs;
  return Array.isArray(cached) && cached.length ? cached : DEFAULT_EVENTS;
}

/** الأحداث الحيّة أو القادمة، مرتبة أسبوعي ثم شهري */
export function liveEventList(now = Date.now()) {
  return eventConfigs()
    .map((cfg) => ({ cfg, ...resolveEvent(cfg, now) }))
    .filter((e) => e.status !== 'ended')
    .sort((a, b) => (a.cfg.type === b.cfg.type ? a.start - b.start : a.cfg.type === 'weekly' ? -1 : 1));
}

export const clanOf = () => db.clans.find((c) => c.joined) || null;

/**
 * يجلب فهرس الأحداث ثم ملفات الأحداث الجديدة فقط (مقارنة الإصدار).
 * إضافة حدث = ملف + سطر في الفهرس، ويظهر تلقائياً بلا تحديث اللعبة.
 */
export async function syncEvents({ force = false } = {}) {
  if (syncEvents.busy) return syncEvents.busy;
  syncEvents.busy = (async () => {
    db.events ||= { version: '', fetchedAt: 0, configs: [], progress: {}, meta: {}, cheer: { date: '', used: 0 } };
    try {
      const bust = force ? Date.now() : db.events.fetchedAt || 0;
      const res = await fetch(`${INDEX_URL}?v=${bust}`, { cache: force ? 'reload' : 'no-cache' });
      if (!res.ok) throw new Error(`index ${res.status}`);
      const index = await res.json();
      const fresh = (index.events || []).filter((e) => e.enabled !== false);
      if (index.version !== db.events.version || !db.events.configs.length || force) {
        const configs = [];
        for (const item of fresh) {
          try {
            const r = await fetch(`assets/events/${item.file}?v=${encodeURIComponent(index.version || '')}`, { cache: 'no-cache' });
            if (!r.ok) continue;
            const cfg = await r.json();
            cfg.__file = item.file;
            configs.push(cfg);
          } catch { /* ملف تالف: نتجاهله ونبقي غيره */ }
        }
        if (configs.length) {
          db.events.configs = configs;
          db.events.version = index.version || '';
        }
      }
      db.events.fetchedAt = Date.now();
      save();
    } catch {
      // بلا شبكة أو داخل APK قديم: النسخة المدمجة تكفي
    } finally {
      syncEvents.busy = null;
      document.dispatchEvent(new CustomEvent('events:update'));
    }
  })();
  return syncEvents.busy;
}

/* ---------- التقدم المشترك ---------- */

const botPoints = (pl, ev) => {
  const h = hash(`${pl.id}:${ev.id}`);
  return ev.cfg.type === 'monthly' ? 80 + (h % 320) : 20 + (h % 90);
};

/** يضمن وجود تقدم التحالف لهذه الدورة، ويطبّق قفل تبديل التحالفات */
export function ensureProgress(ev) {
  const c = clanOf();
  if (!c) return null;
  const p = me();
  const key = progressKey(c.id, ev.id);
  // مع الخادم لا نزرع أعضاء ولا نقاطاً محلية
  if (online.enabled()) return db.events.progress[key] || emptyProgress(c.id, ev.id);
  let prog = db.events.progress[key];
  if (!prog) {
    prog = emptyProgress(c.id, ev.id);
    const meta = (db.events.meta[ev.id] ||= { clanId: c.id, announced: [] });
    const hopping = meta.clanId && meta.clanId !== c.id;
    for (const id of c.members) {
      const pl = db.players.find((x) => x.id === id);
      if (!pl || id === p.id) continue;
      const pts = pl.demo ? botPoints(pl, ev) : Math.round((pl.stars || 0) / 3);
      prog.members[id] = newMember(pl.name, { role: pl.role || 'member', points: pts, now: Date.now(), demo: !!pl.demo });
      prog.clan_total_points += pts;
    }
    // قفل التنقل: لا تُفتح إلا الصناديق التي يصلها التحالف الجديد بعد انضمامي
    prog.members[p.id] = newMember(p.name, { role: p.role || 'member', points: 0, clanBase: hopping ? prog.clan_total_points : 0, now: Date.now() });
    meta.clanId = c.id;
    if (hopping) meta.hopAt = Date.now();
    db.events.progress[key] = prog;
    save();
    return prog;
  }
  const meta = (db.events.meta[ev.id] ||= { clanId: c.id, announced: [] });
  if (meta.clanId !== c.id) {
    meta.clanId = c.id;
    meta.hopAt = Date.now();
    if (prog.members[p.id]) {
      Object.assign(prog.members[p.id], { points: 0, tokens: 0, claimed_tiers: [], pass_claimed: [], joined_at: Date.now(), clan_base_points: prog.clan_total_points });
      save();
    }
  }
  if (!prog.members[p.id]) {
    prog.members[p.id] = newMember(p.name, { role: p.role || 'member', clanBase: prog.clan_total_points, now: Date.now() });
    save();
  }
  return prog;
}

const saveProgress = (prog) => { db.events.progress[progressKey(prog.clan_id, prog.event_id)] = prog; save(); };

function announce(ev, prog) {
  const m = prog.members[online.myId()];
  if (!m) return;
  const meta = (db.events.meta[ev.id] ||= { clanId: prog.clan_id, announced: [] });
  meta.announced ||= [];
  for (const th of [250, 500, 1000]) {
    const key = `${ev.id}:${th}`;
    if (m.points >= th && !meta.announced.includes(key)) {
      meta.announced.push(key);
      postClanSystem(tv('evActivityScore', { name: me().name, n: num(th) }));
    }
  }
}

/** تُنادى بعد الفوز: تضيف نقاطاً لكل حدث حيّ (رصيد التحالف + رصيد العضو) */
export function awardEventPoints({ stars = 1, moves = 0, ice = 0, won = true } = {}) {
  if (!clanOf()) return 0;
  if (online.enabled()) {
    online.sendResult({ won, stars, moves, ice });
    return (won ? 40 + stars * 12 + Math.min(60, moves) : 0) + Math.min(40, ice) * 2;
  }
  if (!won) return 0;
  let added = 0;
  for (const ev of liveEventList()) {
    if (ev.status !== 'live') continue;
    const prog = ensureProgress(ev);
    if (!prog) continue;
    const delta = pointsForWin(ev.cfg, { stars, moves });
    const next = addPoints(prog, online.myId(), me().name, delta, Date.now(), 1);
    saveProgress(next);
    announce(ev, next);
    added += delta;
  }
  if (added) document.dispatchEvent(new CustomEvent('events:update'));
  return added;
}

/* ---------- الجوائز ---------- */

function grant(rewards, p) {
  const got = [];
  if (rewards.coins) { p.coins += rewards.coins; got.push(`🪙 +${num(rewards.coins)}`); }
  if (rewards.gems) { p.gems = (p.gems || 0) + rewards.gems; got.push(`💎 +${num(rewards.gems)}`); }
  for (const [k, v] of Object.entries(rewards.boosters || {})) { p.boosters[k] = (p.boosters[k] || 0) + v; got.push(`${t(k)} ×${v}`); }
  for (const [k, v] of Object.entries(rewards.helpers || {})) { p.helpers[k] = (p.helpers[k] || 0) + v; got.push(`${t(HELPER_NAME[k])} ×${v}`); }
  if (rewards.avatar_frame) {
    p.frames = p.frames || [];
    if (!p.frames.includes(rewards.avatar_frame)) p.frames.push(rewards.avatar_frame);
    p.frame = rewards.avatar_frame;
    got.push(`🖼 ${frameName(rewards.avatar_frame, lang())}`);
  }
  return got;
}

function chip(art, text, label = '') {
  return el('span', { class: 'ev-chip', title: label || text }, img(art, 'ev-chip-ico'), el('b', {}, text));
}

function rewardChips(rewards) {
  return el('div', { class: 'ev-rewards' }, rewardList(rewards).map((r) => {
    if (r.kind === 'coins') return chip('hud_elements/bar_coin', `+${num(r.value)}`, t('coins'));
    if (r.kind === 'gems') return chip('rewards/gems.svg', `+${num(r.value)}`, t('gems'));
    if (r.kind === 'booster') return chip(BOOSTER_ART[r.key] || 'boosters/hammer', `×${r.value}`, t(r.key));
    if (r.kind === 'helper') return chip(HELPER_ART[r.key] || 'ui_icons/gift', `×${r.value}`, t(HELPER_NAME[r.key]));
    if (r.kind === 'frame') return chip(frameArt(r.key).replace(/^assets\//, ''), frameName(r.key, lang()), t('evFrame'));
    return null;
  }));
}

const reasonText = (reason) => ({
  claimed: t('evClaimed'),
  clan: t('evNeedClanPoints'),
  personal: t('evNeedPersonal'),
  hop: t('evHop'),
  ended: t('evEndedClaim'),
  member: t('evJoinFirst'),
}[reason] || t('evLocked'));

/* ---------- واجهة الصناديق ---------- */

function openChest(ev, tier, after) {
  const prog = ensureProgress(ev);
  if (!prog) return joinPrompt();
  const member = prog.members[online.myId()];
  const state = tierState(tier, prog, member);
  const check = canClaimTier(tier, prog, online.myId(), { now: Date.now(), end: ev.end });
  const personal = member?.points || 0;
  let dlg = null;
  const body = [
    el('div', { class: `ev-chest-hero ${state}` }, img('ui_icons/gift', 'ev-chest-art'), el('b', {}, `${t('evChestN')} ${tier.tier}`)),
    el('p', { class: 'note' }, tv('evChestGoal', { clan: num(tier.clan_target), mine: num(tier.min_personal_points) })),
    el('div', { class: 'ev-gate' },
      el('div', { class: 'ev-gate-top' }, el('span', {}, t('evMyContribution')), el('b', {}, `${num(personal)} / ${num(tier.min_personal_points)}`)),
      el('div', { class: 'ev-bar' }, el('i', { style: `width:${Math.min(100, (personal / (tier.min_personal_points || 1)) * 100)}%` }))),
    rewardChips(tier.rewards),
    check.ok
      ? btn(t('evClaim'), async () => {
        if (online.enabled()) {
          try { await online.claim(ev.id, 'tier', tier.tier); } catch (e) { return toast(online.errorText(e)); }
          const got = grant(tier.rewards || {}, me());
          save(); sound.play('win');
          toast(`${t('evClaimOk')} ${got.join(' · ')}`);
          dlg?.close(); after?.();
          return;
        }
        const res = claimTier(prog, online.myId(), tier, { now: Date.now(), end: ev.end });
        if (!res.ok) return toast(reasonText(res.reason));
        saveProgress(res.progress);
        const got = grant(res.rewards, me());
        save();
        sound.play('win');
        postClanSystem(tv('evActivityChest', { name: me().name, tier: tier.tier }), null);
        document.dispatchEvent(new CustomEvent('events:update'));
        toast(`${t('evClaimOk')} ${got.join(' · ')}`);
        dlg?.close();
        after?.();
      }, 'gold')
      : el('div', { class: 'ev-locked-note' }, img('ui_icons/lock', 'ev-lock'), el('b', {}, reasonText(check.reason))),
  ];
  dlg = modal(`${t('evChestN')} ${tier.tier}`, body, {});
}

/* ---------- مركز الحدث ---------- */

export function openEventHub(focusId = '') {
  if (!clanOf()) return joinPrompt();
  if (!liveEventList().length) return toast(t('evNone'));
  syncEvents();
  let list = liveEventList();
  let activeId = list.some((e) => e.id === focusId) ? focusId : list[0].id;

  const wrap = el('div', { class: 'overlay event-overlay' });
  const panel = el('section', { class: 'event-hub', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('evTitle') });
  wrap.append(panel);
  document.getElementById('modals').append(wrap);

  const tabs = el('div', { class: 'ev-tabs' });
  const body = el('div', { class: 'ev-body' });
  let timer = 0;

  const onUpdate = () => {
    if (!panel.isConnected) { document.removeEventListener('events:update', onUpdate); clearInterval(timer); return; }
    draw();
  };
  const close = () => {
    document.removeEventListener('events:update', onUpdate);
    clearInterval(timer);
    wrap.remove();
  };

  function draw() {
    list = liveEventList();
    const ev = list.find((e) => e.id === activeId) || list[0];
    activeId = ev.id;
    const prog = ensureProgress(ev) || emptyProgress('-', ev.id);
    const member = prog.members[online.myId()];
    panel.replaceChildren(header(ev, close), tabs, body);
    tabs.replaceChildren(...list.map((e) => el('button', {
      class: `ev-tab ${e.id === activeId ? 'on' : ''}`, type: 'button',
      onclick: () => { sound.play('click'); activeId = e.id; draw(); },
    },
    img(e.cfg.icon, 'ev-tab-ico'),
    el('span', {}, t(e.cfg.type === 'monthly' ? 'evMonthly' : 'evWeekly')),
    el('i', { 'data-cd': e.id }, formatCountdown(e.end - Date.now())))));
    body.replaceChildren(...sections(ev, prog, member, draw));
    body.scrollTop = 0;
  }

  function header(ev, onClose) {
    return el('header', { class: 'ev-head', style: `--ev:${ev.cfg.accent || '#38BDF8'}` },
      img(ev.cfg.banner, 'ev-banner'),
      el('div', { class: 'ev-shade' }),
      el('button', { class: 'ev-close', type: 'button', 'aria-label': 'close', onclick: onClose }, '✕'),
      el('button', { class: 'ev-q', type: 'button', 'aria-label': t('evRules'), title: t('evRules'), onclick: () => rules(ev) }, '?'),
      el('div', { class: 'ev-head-txt' },
        el('span', { class: 'ev-kicker' }, t(ev.cfg.type === 'monthly' ? 'evMonthly' : 'evWeekly')),
        el('h2', {}, lang() === 'en' ? ev.cfg.title_en : ev.cfg.title_ar),
        el('p', {}, lang() === 'en' ? ev.cfg.tagline_en : ev.cfg.tagline_ar),
        el('span', { class: 'ev-pill' }, img('events/watch', 'ev-watch'), el('b', { 'data-cd': ev.id }, formatCountdown(ev.end - Date.now())))));
  }

  function sections(ev, prog, member, redraw) {
    const c = clanOf();
    const out = [];
    const next = nextMilestone(ev.cfg, prog);
    const ratio = Math.round(progressRatio(ev.cfg, prog) * 100);
    const ready = ev.cfg.milestones.filter((m) => tierState(m, prog, member) === 'ready').length;

    out.push(el('section', { class: 'ev-card ev-pool' },
      el('div', { class: 'ev-card-head' },
        img('events/crystal', 'ev-crystal'),
        el('div', { class: 'ev-card-title' }, el('b', {}, t('evClanPool')), el('small', {}, `${c.name} · ${t('evMembers')} ${num(c.size ?? c.members.length)}`)),
        el('strong', {}, num(prog.clan_total_points))),
      el('div', { class: 'ev-bar big' }, el('i', { style: `width:${ratio}%` })),
      el('div', { class: 'ev-bar-meta' },
        el('span', {}, t('evNext'), ' ', el('b', {}, next ? num(next.clan_target) : '—')),
        el('span', {}, `${ratio}%`),
        ready ? el('em', {}, `🔔 ${ready}`) : null),
      el('div', { class: 'ev-track' }, ev.cfg.milestones.map((tier) => {
        const st = tierState(tier, prog, member);
        return el('button', {
          class: `ev-chest ${st}`, type: 'button', 'aria-label': `${t('evChestN')} ${tier.tier}`,
          onclick: () => { sound.play('click'); openChest(ev, tier, redraw); },
        },
        el('span', { class: 'ev-chest-ring' }, img('ui_icons/gift', 'ev-chest-ico'),
          img(st === 'claimed' ? 'ui_icons/check' : st === 'ready' ? 'ui_icons/star' : 'ui_icons/lock', 'ev-chest-badge')),
        el('b', {}, `${tier.tier}`),
        el('small', {}, num(tier.clan_target)));
      })),
      el('p', { class: 'ev-hint' }, t('evTrackHint'))));

    out.push(el('div', { class: 'ev-actions' },
      btn(`📣 ${t('evShare')}`, () => {
        if (online.enabled()) return online.share(ev.cfg.type).then(() => toast(t('evShared'))).catch((e) => toast(online.errorText(e)));
        postClanSystem('', {
          title: t('evShareCard'),
          sub: `${c.name} · ${lang() === 'en' ? ev.cfg.title_en : ev.cfg.title_ar}`,
          points: prog.clan_total_points,
        });
        toast(t('evShared'));
      }, 'blue small'),
      btn(`❔ ${t('evRules')}`, () => rules(ev), 'blue small')));

    if (ev.cfg.pass?.length) out.push(passCard(ev, prog, member, redraw));

    const rows = Object.entries(prog.members).sort((a, b) => (b[1].points || 0) - (a[1].points || 0));
    out.push(el('section', { class: 'ev-card ev-board' },
      el('div', { class: 'ev-board-head' }, el('b', {}, t('evContribution')), el('small', {}, t('evContributionNote'))),
      el('div', { class: 'ev-rows' }, rows.map(([id, m], i) => memberRow(id, m, i, ev, prog, redraw)))));

    if (ev.cfg.type === 'monthly') out.push(clanRankCard(ev));

    out.push(el('p', { class: 'ev-foot' }, t('evResetNote')));
    out.push(el('p', { class: 'ev-foot dim' }, t(online.enabled() ? (online.reachable ? 'srvLive' : 'srvOffline') : 'evSeedNote')));
    return out;
  }

  function memberRow(id, m, i, ev, prog, redraw) {
    const pl = db.players.find((x) => x.id === id) || { name: m.name, avatar: 0 };
    const isMe = id === online.myId();
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
    const cheer = isMe ? el('span', { class: 'ev-you' }, t('evYou'))
      : btn('👏', () => {
        if (online.enabled()) return online.cheer(id).then(() => { sound.play('click'); toast(t('evCheered')); }).catch((e) => toast(online.errorText(e)));
        if (cheerMember(ev, prog, id)) redraw(); }, 'small ev-cheer', { 'aria-label': t('evCheer'), title: t('evCheer') });
    return el('div', { class: `ev-row ${isMe ? 'me' : ''}` },
      el('b', { class: 'ev-rank' }, medal),
      avatar({ ...pl, name: m.name }, 'ev-avatar'),
      el('span', { class: 'ev-name' }, el('b', {}, m.name || pl.name), el('small', {}, t(m.role === 'leader' ? 'evLeader' : m.role === 'co' ? 'evCo' : 'evMember'))),
      el('span', { class: 'ev-pts' }, el('b', {}, num(m.points)), el('small', {}, `⭐ ${num(m.tokens || 0)}`)),
      cheer);
  }

  function passCard(ev, prog, member, redraw) {
    return el('section', { class: 'ev-card ev-pass' },
      el('div', { class: 'ev-board-head' }, el('b', {}, t('evPass')), el('small', {}, t('evPassNote'))),
      el('div', { class: 'ev-pass-track' }, ev.cfg.pass.map((step) => {
        const st = passState(step, member);
        return el('button', {
          class: `ev-pass-step ${st}`, type: 'button',
          onclick: async () => {
            if (online.enabled()) {
              if (st !== 'ready') return toast(reasonText(st === 'claimed' ? 'claimed' : 'personal'));
              try { await online.claim(ev.id, 'pass', step.points); } catch (e) { return toast(online.errorText(e)); }
              const got = grant(step.rewards || {}, me());
              save(); sound.play('win');
              toast(`🎟 ${got.join(' · ')}`);
              return redraw();
            }
            const res = claimPass(prog, online.myId(), step, { now: Date.now(), end: ev.end });
            if (!res.ok) return toast(reasonText(res.reason));
            saveProgress(res.progress);
            const got = grant(res.rewards, me());
            save(); sound.play('win');
            toast(`🎟 ${got.join(' · ')}`);
            document.dispatchEvent(new CustomEvent('events:update'));
            redraw();
          },
        },
        el('b', {}, `${num(step.points)}`),
        el('small', {}, st === 'claimed' ? `✓ ${t('evClaimed')}` : st === 'ready' ? t('evClaim') : t('evPoints')),
        rewardChips(step.rewards));
      })));
  }

  function clanRankCard(ev) {
    const top = [...db.clans].sort((a, b) => b.score - a.score).slice(0, 3);
    const rankReward = (i) => {
      const r = ev.cfg.leaderboard_rewards?.[i]?.rewards || {};
      const bits = [];
      if (r.gems) bits.push(`💎 ${num(r.gems)}`);
      if (r.avatar_frame) bits.push('🖼');
      return bits.join(' ');
    };
    return el('section', { class: 'ev-card ev-rank' },
      el('div', { class: 'ev-board-head' }, el('b', {}, t('evClanRank')), el('small', {}, t('evClanRankNote'))),
      el('div', { class: 'ev-rows' }, top.map((cl, i) => el('div', { class: 'ev-rank-row' },
        el('b', {}, `#${i + 1}`),
        img('hud_elements/clanflag', 'ev-flag'),
        el('span', {}, cl.name),
        el('small', {}, rankReward(i))))),
      rankClaim(ev));
  }

  function rankClaim(ev) {
    const rank = online.enabled() ? online.state().snapshot?.rank : null;
    if (!rank || online.state().snapshot.claims.some((c) => c.kind === 'rank' && c.event_id === rank.eventId)) return null;
    return btn(`🏆 #${rank.rank} ${t('claim')}`, async () => {
      try { await online.claimRank(); } catch (e) { return toast(online.errorText(e)); }
      const got = grant(ev.cfg.leaderboard_rewards?.[rank.rank - 1]?.rewards || {}, me());
      save(); sound.play('win'); toast(got.join(' · '));
    }, 'gold small');
  }

  draw();
  timer = setInterval(() => {
    if (!panel.isConnected) { clearInterval(timer); document.removeEventListener('events:update', onUpdate); return; }
    const ev = list.find((e) => e.id === activeId);
    panel.querySelectorAll('[data-cd]').forEach((n) => { if (n.dataset.cd === ev.id) n.textContent = formatCountdown(ev.end - Date.now()); });
    tabs.querySelectorAll('[data-cd]').forEach((n) => {
      const e2 = list.find((x) => x.id === n.dataset.cd);
      if (e2) n.textContent = formatCountdown(e2.end - Date.now());
    });
  }, 1000);
  document.addEventListener('events:update', onUpdate);
}

function rules(ev) {
  const list = (lang() === 'en' ? ev.cfg.rules_en : ev.cfg.rules_ar) || ev.cfg.rules_ar || [];
  modal(t('evRules'), [
    img(ev.cfg.icon, 'hero round'),
    el('ul', { class: 'ev-rules' }, list.map((r) => el('li', {}, r))),
    el('p', { class: 'note' }, tv('evDates', { start: new Date(ev.start).toISOString().slice(0, 16).replace('T', ' '), end: new Date(ev.end).toISOString().slice(0, 16).replace('T', ' ') })),
  ]);
}

function joinPrompt() {
  modal(t('evNoClan'), [
    img('events/crystal', 'hero'),
    el('p', {}, t('evNoClanNote')),
    btn(t('evJoinClan'), () => { closeAll(); import('./screens.js').then((m) => m.go('clans')); }, 'gold'),
  ], {});
}

function cheerMember(ev, prog, id) {
  const m = prog.members[id];
  if (!m) return false;
  const day = today();
  if (db.events.cheer.date !== day) db.events.cheer = { date: day, used: 0 };
  if (db.events.cheer.used >= 5) { toast(t('evCheerLimit')); return false; }
  db.events.cheer.used += 1;
  m.points = (m.points || 0) + 5;
  prog.clan_total_points += 5;
  prog.updated_at = Date.now();
  saveProgress(prog);
  postClanSystem(tv('evCheerMsg', { from: me().name, to: m.name }));
  sound.play('click');
  toast(t('evCheered'));
  document.dispatchEvent(new CustomEvent('events:update'));
  return true;
}

/* ---------- أيقونات الرئيسية ---------- */

export function eventBadges() {
  const host = el('div', { class: 'event-badges', id: 'event-badges' });
  drawBadges(host, true);
  return host;
}

function drawBadges(host, force = false) {
  if (!host || (!force && !host.isConnected)) return;
  const list = liveEventList();
  host.replaceChildren(...list.map((ev) => {
    const prog = clanOf() ? ensureProgress(ev) : null;
    const member = prog?.members?.[online.myId()];
    const ratio = Math.round(progressRatio(ev.cfg, prog || { clan_total_points: 0 }) * 100);
    const ready = prog ? ev.cfg.milestones.some((m) => tierState(m, prog, member) === 'ready') : false;
    return el('button', {
      class: `event-badge ${ev.cfg.type}`, type: 'button', 'aria-label': ev.cfg.title_ar, title: ev.cfg.title_ar,
      onclick: () => { sound.play('click'); openEventHub(ev.id); },
    },
    el('span', { class: 'ring', style: `--p:${ratio}%` }, img(ev.cfg.icon, 'badge-art')),
    el('b', { class: 'badge-cd', 'data-badge': ev.id }, shortCountdown(ev.end - Date.now())),
    ready ? el('i', { class: 'dot' }) : null);
  }));
  if (!list.length) host.replaceChildren();
}

document.addEventListener('events:update', () => document.querySelectorAll('.event-badges').forEach((h) => drawBadges(h)));

setInterval(() => {
  const badgeNodes = document.querySelectorAll('[data-badge]');
  const cdNodes = document.querySelectorAll('[data-cd]');
  if (!badgeNodes.length && !cdNodes.length) return;
  const list = liveEventList();
  const find = (id) => list.find((e) => e.id === id);
  badgeNodes.forEach((n) => { const ev = find(n.dataset.badge); if (ev) n.textContent = shortCountdown(ev.end - Date.now()); });
  cdNodes.forEach((n) => { const ev = find(n.dataset.cd); if (ev) n.textContent = formatCountdown(ev.end - Date.now()); });
}, 1000);
