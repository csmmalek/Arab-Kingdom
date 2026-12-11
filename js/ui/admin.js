// لوحة المطور — تُحمَّل فقط بعد تسجيل دخول حساب المطور
import { CONFIG } from '../config/game.js';
import { SOUNDS } from '../config/sounds.js';
import { db, save, me, logs, log, importData, resetAll, applyOverrides, pendingOrders, openReports } from './store.js';
import { el, btn, modal, toast, closeAll } from './dom.js';
import { generateLevel, TOTAL_LEVELS } from '../core/levels.js';
import { BLOCKERS } from '../core/defs.js';
import { current } from './game-view.js';
import { play, go } from './screens.js';
import { syncEvents, liveEventList, openEventHub, awardEventPoints } from './events.js';
import { openAccount, cloudState, cloudTopPlayers } from './account.js';
import * as B from '../core/backend.js';

const field = (value, label, type = 'text') => el('input', { class: 'field', type, value: String(value ?? ''), placeholder: label, 'aria-label': label });
const row = (...k) => el('div', { class: 'row wrap' }, k);
const done = (msg) => { save(); toast('✓ ' + msg); log('admin: ' + msg); };

function players(box) {
  const q = field('', 'بحث: الاسم / المعرّف / البريد');
  const list = el('div');
  const draw = () => {
    const s = q.value.toLowerCase();
    list.replaceChildren(...db.players.filter((p) => `${p.name} ${p.id} ${p.email}`.toLowerCase().includes(s)).map((p) => {
      const f = {};
      for (const k of ['coins', 'gems', 'lives', 'stars', 'level']) f[k] = field(p[k] ?? 0, k, 'number');
      return el('details', {}, el('summary', {}, `${p.name} · ${p.id}${p.demo ? ' (demo)' : ''}`),
        Object.entries(f).map(([k, input]) => el('label', {}, k, input)),
        row(btn('حفظ', () => { for (const k in f) p[k] = Math.max(k === 'level' ? 1 : 0, Math.min(k === 'level' ? TOTAL_LEVELS : 1e9, Number(f[k].value) || 0)); done('player ' + p.id); }, 'gold small'),
          btn('تصفير', () => { const backup = { ...p, backup: undefined, boosters: { ...p.boosters } }; Object.assign(p, { coins: CONFIG.startCoins, gems: CONFIG.startGems, stars: 0, level: 1, lives: CONFIG.maxLives, boosters: { ...CONFIG.startBoosters }, frame: '', frames: [], backup }); done('reset ' + p.id); draw(); }, 'blue small'),
          p.backup && btn('استعادة', () => { Object.assign(p, p.backup, { backup: undefined }); done('restore ' + p.id); draw(); }, 'blue small')));
    }));
  };
  q.addEventListener('input', draw);
  box.append(q, list); draw();
}
function levels(box) {
  const n = field(me().level, `رقم المرحلة 1..${TOTAL_LEVELS}`, 'number');
  const pick = () => Math.max(1, Math.min(TOTAL_LEVELS, Number(n.value) || 1));
  const type = el('select', { class: 'field', 'aria-label': 'عائق' }, Object.entries(BLOCKERS).map(([k, v]) => el('option', { value: k }, `${v.ar} (${v.from}+)`)));
  box.append(n,
    row(btn('اختبار المرحلة', () => play(pick(), { test: true }), 'gold small'),
      btn('الانتقال إليها', () => { me().level = pick(); done('jump ' + pick()); }, 'blue small'),
      btn('فتح كل المراحل', () => { me().level = TOTAL_LEVELS; done('unlock all'); }, 'blue small')),
    type, btn('اختبار هذا العائق', () => { for (let i = 1; i <= TOTAL_LEVELS; i++) if (generateLevel(i).blockers.some((b) => b.type === type.value)) return play(i, { test: true }); }, 'blue small'),
    row(btn('فوز فوري', () => { if (!current) return toast('ابدأ مرحلة أولاً'); closeAll(); current.win(); }, 'gold small'),
      btn('خسارة فورية', () => { if (!current) return toast('ابدأ مرحلة أولاً'); closeAll(); current.lose(); }, 'blue small')));
}
function clans(box) {
  for (const c of db.clans) {
    const name = field(c.name, 'name'), score = field(c.score, 'score', 'number'), rank = field(c.rank, 'rank', 'number');
    box.append(el('details', {}, el('summary', {}, c.name), name, score, rank,
      btn('حفظ', () => { c.name = name.value.trim() || c.name; c.score = Number(score.value) || 0; c.rank = Number(rank.value) || 0; done('clan ' + c.id); }, 'gold small'),
      c.members.map((id) => {
        const p = db.players.find((x) => x.id === id);
        if (!p) return null;
        const h = field(p.helped, 'قلوب', 'number');
        const line = row(el('span', {}, `${p.name} [${p.role || 'member'}]`), h,
          btn('ترقية', () => { p.role = p.role === 'co' ? 'leader' : 'co'; done('promote ' + p.name); }, 'blue small'),
          btn('طرد', () => { c.members = c.members.filter((x) => x !== id); if (id === db.meId) c.joined = false; done('kick ' + p.name); line.remove(); }, 'blue small'));
        h.addEventListener('change', () => { p.helped = Number(h.value) || 0; done('hearts ' + p.name); });
        return line;
      })));
  }
}
function moderation(box, redraw) {
  const id = field('', 'معرّف اللاعب'), reason = field('', 'السبب'), hours = field(24, 'ساعات (0 = دائم)', 'number');
  box.append(el('h3', {}, 'الحظر'), id, reason, hours, btn('حظر', () => {
    if (!db.players.some((p) => p.id === id.value.trim())) return toast('معرّف غير موجود');
    if (id.value.trim() === db.meId) return toast('لا يمكن حظر حساب المطور الحالي');
    const h = Number(hours.value) || 0;
    const ban = { id: 'B-' + Date.now().toString(36), playerId: id.value.trim(), reason: reason.value, until: h > 0 ? Date.now() + h * 3600000 : 0 };
    db.bans.push(ban); db.punishLog.push({ ...ban, action: 'ban', at: Date.now() }); done('ban ' + ban.playerId); redraw();
  }, 'gold small'),
    ...db.bans.filter((b) => !b.lifted).map((b) => row(el('span', {}, `${b.playerId} · ${b.until ? new Date(b.until).toLocaleString() : 'دائم'}`),
      btn('فك', () => { b.lifted = true; db.punishLog.push({ ...b, action: 'unban', at: Date.now() }); done('unban ' + b.playerId); redraw(); }, 'blue small'))),
    el('h3', {}, 'سجل العقوبات'), el('pre', {}, db.punishLog.map((x) => `${new Date(x.at).toLocaleString()} ${x.action} ${x.playerId} ${x.reason}`).join('\n') || '—'));
}

const STATUS = { pending: 'قيد الانتظار', done: 'مكتمل', rejected: 'مرفوض' };
function mailbox(box, redraw) {
  let tab = 'orders';
  const draw = () => {
    const orders = db.orders.length, reports = db.reports.length;
    box.replaceChildren(el('div', { class: 'tabs' },
      btn(`الطلبات (${orders})`, () => { tab = 'orders'; draw(); }, `tab ${tab === 'orders' ? 'selected' : ''}`),
      btn(`البلاغات (${reports})`, () => { tab = 'reports'; draw(); }, `tab ${tab === 'reports' ? 'selected' : ''}`)));
    const body = el('div');
    if (tab === 'orders') {
      const pending = db.orders.filter((o) => o.status === 'pending');
      const total = pending.reduce((s, o) => s + o.usd, 0);
      body.append(el('p', { class: 'note' }, `طلبات قيد الانتظار: ${pending.length} · إجمالي ${total.toFixed(2)}$`));
      if (!db.orders.length) body.append(el('p', { class: 'note' }, 'لا توجد طلبات بعد — تصل من متجر الجواهر.'));
      for (const o of db.orders) {
        const set = (status) => { o.status = status; o.doneAt = Date.now(); done(`order ${o.id} ${status}`); draw(); };
        body.append(el('div', { class: 'row wrap' },
          el('span', {}, el('b', { dir: 'ltr' }, o.id), el('small', { dir: 'ltr' }, `${o.packId} · ${o.gems}💎 · ${o.usd.toFixed(2)}$`),
            el('small', {}, `${o.playerName} · ${o.email || '—'} · ${new Date(o.at).toLocaleString()}`)),
          el('b', { class: `status ${o.status}` }, STATUS[o.status] || o.status),
          o.status !== 'done' && btn('إتمام', () => set('done'), 'gold small'),
          o.status !== 'rejected' && btn('رفض', () => set('rejected'), 'blue small')));
      }
    } else {
      body.append(el('h3', {}, 'البلاغات'));
      if (!db.reports.length) body.append(el('p', { class: 'note' }, 'لا توجد بلاغات بعد.'));
      for (const r of db.reports) {
        body.append(el('div', { class: 'row wrap' },
          el('span', {}, el('b', { dir: 'ltr' }, r.id), el('small', {}, `${r.from} · ${new Date(r.at).toLocaleString()}`), el('small', {}, r.reason)),
          el('b', { class: `status ${r.status}` }, r.status === 'open' ? 'مفتوح' : 'مغلق'),
          btn(r.status === 'open' ? 'إغلاق' : 'إعادة فتح', () => { r.status = r.status === 'open' ? 'closed' : 'open'; done('report ' + r.id); draw(); }, 'blue small')));
      }
      const id = field('', 'معرّف اللاعب المحظور'), reason = field('', 'سبب البلاغ'), hours = field(0, 'حظر لساعات (0 = بلا حظر)', 'number');
      body.append(el('h3', {}, 'حظر سريع'), id, reason, hours, btn('حظر', () => {
        if (!db.players.some((p) => p.id === id.value.trim())) return toast('معرّف غير موجود');
        const h = Number(hours.value) || 0;
        if (h > 0) { db.bans.push({ id: 'B-' + Date.now().toString(36), playerId: id.value.trim(), reason: reason.value, until: Date.now() + h * 3600000 }); done('ban ' + id.value); draw(); }
        else toast('حدد عدد الساعات');
      }, 'gold small'));
    }
    box.append(body);
  };
  draw();
}

function cloudPage(box) {
  const st = cloudState();
  const info = el('div', { class: 'note' });
  const list = el('div');
  info.textContent = st.configured
    ? `Firebase: ${B.config().projectId} · ${st.signedIn ? st.user.email : 'غير مسجّل'} · uid: ${st.user?.uid || '—'}`
    : 'لم تُضبط Firebase.';
  const load = async () => {
    if (!st.configured || !st.signedIn) { list.replaceChildren(el('p', { class: 'note' }, 'سجّل الدخول أولاً.')); return; }
    list.replaceChildren(el('p', { class: 'note' }, '…'));
    try {
      const admin = await B.isAdmin();
      const rows = await cloudTopPlayers(20);
      list.replaceChildren(
        el('p', { class: 'note' }, admin ? '✓ حسابك مشرف' : '✗ حسابك ليس مشرفاً (أضف مستند admins/{uid})'),
        el('h3', {}, 'أفضل اللاعبين'),
        ...rows.map((r, i) => el('div', { class: 'row' }, el('b', {}, `#${i + 1}`), el('span', {}, r.name), el('b', {}, String(r.stars || 0)))),
        el('h3', {}, 'الأعضاء (آخر التحديثات)'),
        ...rows.slice(0, 8).map((r) => el('div', { class: 'row' }, el('span', { dir: 'ltr' }, r.id), el('b', {}, r.name), el('small', {}, `Lv ${r.level || 1}`))),
      );
    } catch (e) { list.replaceChildren(el('p', { class: 'note err' }, e.message)); }
  };
  box.append(el('h3', {}, '☁️ السحابة'), info,
    row(btn('حساب Firebase', () => openAccount(), 'gold small'), btn('تحديث', load, 'blue small'),
      btn('رفع تقدمي', async () => { try { await B.saveProfile(me()); toast('✓ synced'); } catch (e) { toast(e.message); } }, 'blue small')),
    list);
  load();
}

function eventsPage(box) {
  const info = el('div', { class: 'note', dir: 'rtl' });
  const area = el('pre', { class: 'field', dir: 'ltr', style: 'max-height:160px;overflow:auto' });
  const draw = () => {
    info.textContent = `النسخة: ${db.events.version || '—'} · الأحداث: ${liveEventList().map((e) => `${e.cfg.type} (${e.id})`).join(' · ') || 'لا شيء'}`;
    area.textContent = JSON.stringify({ meta: db.events.meta, progress: db.events.progress }, null, 1).slice(0, 4000);
  };
  draw();
  box.append(el('h3', {}, 'الأحداث السحابية'), info,
    row(btn('تحديث من السحابة', async () => { await syncEvents({ force: true }); draw(); toast('✓ sync'); }, 'gold small'),
      btn('فتح مركز الحدث', () => openEventHub(), 'blue small'),
      btn('+500 نقطة اختبار', () => { awardEventPoints({ stars: 3, moves: 30 }); for (const k in db.events.progress) { const p = db.events.progress[k]; p.clan_total_points += 500; } save(); draw(); toast('✓ +500'); }, 'blue small'),
      btn('تصفير تقدم الأحداث', () => { db.events.progress = {}; db.events.meta = {}; save(); draw(); toast('✓ reset'); }, 'blue small')),
    area);
}

function data(box) {
  const area = el('textarea', { class: 'field', rows: 7, dir: 'ltr', 'aria-label': 'JSON' });
  const json = (label, getter, setter) => row(btn(`عرض ${label}`, () => { area.value = JSON.stringify(getter(), null, 2); area.dataset.target = label; }, 'blue small'),
    btn(`حفظ ${label}`, () => { if (area.dataset.target !== label) return toast('اعرضه أولاً'); try { setter(JSON.parse(area.value)); applyOverrides(); done(label); } catch (e) { toast(e.message); } }, 'gold small'));
  const n = field(1, 'رقم المرحلة للتحرير', 'number');
  box.append(area,
    json('البيانات', () => db, (v) => importData(JSON.stringify(v))),
    json('الإعدادات', () => ({ prices: CONFIG.prices, flags: CONFIG.flags, lifeMinutes: CONFIG.lifeMinutes, winCoins: CONFIG.winCoins }), (v) => { db.overrides.config = v; }),
    json('الأصوات', () => SOUNDS, (v) => { db.overrides.sounds = v; }),
    n, json('المرحلة', () => generateLevel(Number(n.value), db.overrides.levels[n.value]), (v) => { db.overrides.levels[v.id] = v; }),
    row(btn('تنزيل نسخة JSON', () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' })), download: 'arab-kingdom-data.json' }); a.click(); }, 'blue small'),
      btn('+ هدية اختبارية', () => { const p = me(); p.coins += 5000; for (const k in p.boosters) p.boosters[k] += 5; p.lives = CONFIG.maxLives; done('gift'); }, 'gold small'),
      btn('تصفير كل شيء', () => { if (confirm('حذف كل البيانات المحلية؟')) { resetAll(); done('wipe'); go('home'); } }, 'blue small')),
    el('h3', {}, 'Logs'), el('pre', { dir: 'ltr' }, logs.slice(-60).join('\n') || '—'));
}

export function openAdmin() {
  closeAll();
  const box = el('div', { class: 'admin' });
  const pages = { 'اللاعبون': players, 'المراحل': levels, 'التحالفات': clans, [`بريد المطور (${pendingOrders() + openReports()})`]: mailbox, 'الحظر': moderation, 'الأحداث': eventsPage, 'السحابة': cloudPage, 'البيانات': data };
  let active = 'اللاعبون';
  const draw = () => {
    box.replaceChildren(el('div', { class: 'tabs' }, Object.keys(pages).map((k) => btn(k, () => { active = k; draw(); }, `tab ${k === active ? 'selected' : ''}`))));
    const body = el('div');
    box.append(body, el('small', { class: 'note' }, 'تعمل على بيانات هذا الجهاز فقط (لا يوجد خادم).'));
    pages[active](body, draw);
  };
  draw();
  modal('Admin', box);
}
