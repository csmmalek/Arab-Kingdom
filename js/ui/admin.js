// لوحة المشرف السحابية — متصلة حصراً بـ Firestore و Cloud Functions بعد التحقق من admins/{uid}
import { db, me } from './store.js';
import { el, btn, modal, toast, closeAll } from './dom.js';
import { generateLevel, TOTAL_LEVELS } from '../core/levels.js';
import { BLOCKERS } from '../core/defs.js';
import { current } from './game-view.js';
import { play } from './screens.js';
import { openAccount, cloudState, cloudTopPlayers, isCloudAdmin } from './account.js';
import { fetchSupportWhatsApp } from '../firebase/economy.js';
import {
  adminListGemOrders,
  adminReviewGemOrder,
  adminListReports,
  adminResolveReport,
  adminBanPlayer,
  adminUnbanPlayer,
  adminUpdatePublicConfig,
  adminListTransactions,
} from '../firebase/moderation.js';
import { friendlyFirebaseError } from '../firebase/errors.js';
import { t } from './i18n.js';

const fbLang = () => (db.settings.lang === 'en' ? 'en' : 'ar');
const field = (value, label, type = 'text') => el('input', { class: 'field', type, value: String(value ?? ''), placeholder: label, 'aria-label': label });
const row = (...k) => el('div', { class: 'row wrap' }, k);

function cloudOrdersPage(box) {
  box.replaceChildren(el('p', { class: 'note dim' }, t('loading')));
  adminListGemOrders(40).then((orders) => {
    const pending = orders.filter((o) => o.status === 'pending');
    const totalUsd = pending.reduce((s, o) => s + Number(o.usd || 0), 0);
    const list = orders.map((o) => {
      const review = async (triggerBtn, decision) => {
        triggerBtn.disabled = true;
        try {
          await adminReviewGemOrder({ orderId: o.id, decision });
          toast(`✓ ${o.id} (${decision})`);
          cloudOrdersPage(box);
        } catch (err) {
          toast(friendlyFirebaseError(err, fbLang()));
          triggerBtn.disabled = false;
        }
      };
      return el('div', { class: 'row wrap' },
        el('span', {},
          el('b', { dir: 'ltr' }, `#${o.id}`),
          el('small', { dir: 'ltr' }, `${o.packId} · ${o.gems}💎 · $${Number(o.usd || 0).toFixed(2)}`),
          el('small', {}, `${o.playerName || o.uid} · 📱 ${o.phone || '—'}`),
          el('small', { dir: 'ltr' }, `uid: ${o.uid}`)),
        el('b', { class: `status ${o.status}` }, o.status),
        o.status === 'pending' ? btn('موافقة وإضافة الجواهر', (e) => review(e.currentTarget, 'approved'), 'gold small') : null,
        o.status === 'pending' ? btn('رفض', (e) => review(e.currentTarget, 'rejected'), 'blue small') : null);
    });
    box.replaceChildren(
      row(el('p', { class: 'note' }, `طلبات قيد الانتظار: ${pending.length} · $${totalUsd.toFixed(2)}`), btn('تحديث', () => cloudOrdersPage(box), 'blue small')),
      ...(list.length ? list : [el('p', { class: 'note' }, 'لا توجد طلبات شحن بعد.')]),
    );
  }).catch((err) => box.replaceChildren(el('p', { class: 'note err' }, friendlyFirebaseError(err, fbLang()))));
}

function cloudReportsPage(box) {
  box.replaceChildren(el('p', { class: 'note dim' }, t('loading')));
  adminListReports(40).then((reports) => {
    const resolve = async (triggerBtn, reportId, status) => {
      triggerBtn.disabled = true;
      try {
        await adminResolveReport({ reportId, status });
        toast('✓ ' + status);
        cloudReportsPage(box);
      } catch (err) {
        toast(friendlyFirebaseError(err, fbLang()));
        triggerBtn.disabled = false;
      }
    };
    const items = reports.map((r) => el('div', { class: 'row wrap' },
      el('span', {},
        el('b', { dir: 'ltr' }, `#${r.id} [${r.context || 'support'}]`),
        el('small', { dir: 'ltr' }, `from: ${r.reporterUid}${r.targetUid ? ` → target: ${r.targetUid}` : ''}`),
        el('small', {}, r.reason || '')),
      el('b', { class: `status ${r.status}` }, r.status),
      r.status === 'open' ? btn('حلّ', (e) => resolve(e.currentTarget, r.id, 'resolved'), 'gold small') : null,
      r.status === 'open' ? btn('تجاهل', (e) => resolve(e.currentTarget, r.id, 'dismissed'), 'blue small') : null,
      r.targetUid ? btn('حظر 24س', async (e) => {
        e.currentTarget.disabled = true;
        try {
          await adminBanPlayer({ targetUid: r.targetUid, reason: r.reason || 'Report action', hours: 24 });
          toast('✓ Banned 24h');
        } catch (err) {
          toast(friendlyFirebaseError(err, fbLang()));
          e.currentTarget.disabled = false;
        }
      }, 'blue small') : null));

    box.replaceChildren(
      row(el('h3', {}, 'البلاغات السحابية'), btn('تحديث', () => cloudReportsPage(box), 'blue small')),
      ...(items.length ? items : [el('p', { class: 'note' }, 'لا توجد بلاغات بعد.')]),
    );
  }).catch((err) => box.replaceChildren(el('p', { class: 'note err' }, friendlyFirebaseError(err, fbLang()))));
}

function cloudTransactionsPage(box) {
  box.replaceChildren(el('p', { class: 'note dim' }, t('loading')));
  adminListTransactions(40).then((txs) => {
    const items = txs.map((tx) => el('div', { class: 'row wrap' },
      el('span', {},
        el('b', {}, tx.summary || tx.type),
        el('small', { dir: 'ltr' }, `${tx.uid} · ${tx.refId || tx.id}`)),
      el('b', { dir: 'ltr' }, `${tx.deltaCoins ? `${tx.deltaCoins > 0 ? '+' : ''}${tx.deltaCoins}🪙 ` : ''}${tx.deltaGems ? `${tx.deltaGems > 0 ? '+' : ''}${tx.deltaGems}💎` : ''}`)));
    box.replaceChildren(
      row(el('h3', {}, 'سجل المعاملات'), btn('تحديث', () => cloudTransactionsPage(box), 'blue small')),
      ...(items.length ? items : [el('p', { class: 'note' }, 'لا توجد معاملات بعد.')]),
    );
  }).catch((err) => box.replaceChildren(el('p', { class: 'note err' }, friendlyFirebaseError(err, fbLang()))));
}

function cloudModerationPage(box) {
  const uidInput = field('', 'UID اللاعب');
  const reasonInput = field('', 'سبب الحظر');
  const hoursInput = field(24, 'ساعات (0 = دائم)', 'number');
  const waInput = field('', 'رقم واتساب الدعم (مثال: 966501234567)');
  waInput.dir = 'ltr';

  fetchSupportWhatsApp().then((ph) => { if (ph) waInput.value = ph; }).catch(() => {});

  box.replaceChildren(
    el('h3', {}, 'الحظر السحابي'),
    uidInput,
    reasonInput,
    hoursInput,
    row(
      btn('حظر اللاعب', async (e) => {
        const targetUid = uidInput.value.trim();
        if (!targetUid) return toast('أدخل UID');
        e.currentTarget.disabled = true;
        try {
          await adminBanPlayer({ targetUid, reason: reasonInput.value.trim(), hours: Number(hoursInput.value) || 0 });
          toast('✓ تم الحظر');
        } catch (err) {
          toast(friendlyFirebaseError(err, fbLang()));
        } finally {
          e.currentTarget.disabled = false;
        }
      }, 'gold small'),
      btn('فك الحظر', async (e) => {
        const targetUid = uidInput.value.trim();
        if (!targetUid) return toast('أدخل UID');
        e.currentTarget.disabled = true;
        try {
          await adminUnbanPlayer(targetUid);
          toast('✓ تم فك الحظر');
        } catch (err) {
          toast(friendlyFirebaseError(err, fbLang()));
        } finally {
          e.currentTarget.disabled = false;
        }
      }, 'blue small'),
    ),
    el('h3', {}, 'إعداد واتساب الدعم'),
    waInput,
    btn('حفظ رقم الواتساب', async (e) => {
      e.currentTarget.disabled = true;
      try {
        await adminUpdatePublicConfig({ whatsappPhone: waInput.value.trim() });
        toast('✓ تم التحديث');
      } catch (err) {
        toast(friendlyFirebaseError(err, fbLang()));
      } finally {
        e.currentTarget.disabled = false;
      }
    }, 'gold small'),
  );
}

function cloudPage(box) {
  const st = cloudState();
  const info = el('div', { class: 'note' });
  const list = el('div');
  info.textContent = st.configured
    ? `Firebase: ${st.user?.email || '—'} · uid: ${st.user?.uid || '—'}`
    : 'لم تُضبط Firebase.';
  const load = async () => {
    if (!st.configured || !st.user) { list.replaceChildren(el('p', { class: 'note' }, 'سجّل الدخول أولاً.')); return; }
    list.replaceChildren(el('p', { class: 'note' }, '…'));
    try {
      const admin = await isCloudAdmin();
      const rows = await cloudTopPlayers(25);
      list.replaceChildren(
        el('p', { class: 'note' }, admin ? '✓ حسابك مشرف موثّق' : '✗ حسابك ليس مشرفاً'),
        el('h3', {}, 'أفضل اللاعبين'),
        ...rows.map((r, i) => el('div', { class: 'row' },
          el('b', {}, `#${i + 1}`),
          el('span', {}, r.name || r.uid),
          el('small', { dir: 'ltr' }, r.uid),
          el('b', {}, `⭐ ${r.stars || 0} · Lv ${r.level || 1}`))),
      );
    } catch (e) { list.replaceChildren(el('p', { class: 'note err' }, friendlyFirebaseError(e, fbLang()))); }
  };
  box.append(el('h3', {}, '☁️ السحابة'), info,
    row(btn('حساب Firebase', () => openAccount(), 'gold small'), btn('تحديث', load, 'blue small')),
    list);
  load();
}

function levels(box) {
  const n = field(me().level, `رقم المرحلة 1..${TOTAL_LEVELS}`, 'number');
  const pick = () => Math.max(1, Math.min(TOTAL_LEVELS, Number(n.value) || 1));
  const type = el('select', { class: 'field', 'aria-label': 'عائق' }, Object.entries(BLOCKERS).map(([k, v]) => el('option', { value: k }, `${v.ar} (${v.from}+)`)));
  box.append(n,
    row(btn('اختبار المرحلة', () => play(pick(), { test: true }), 'gold small')),
    type, btn('اختبار هذا العائق', () => { for (let i = 1; i <= TOTAL_LEVELS; i++) if (generateLevel(i).blockers.some((b) => b.type === type.value)) return play(i, { test: true }); }, 'blue small'),
    row(btn('فوز اختباري', () => { if (!current) return toast('ابدأ مرحلة أولاً'); closeAll(); current.win(); }, 'gold small'),
      btn('خسارة اختبارية', () => { if (!current) return toast('ابدأ مرحلة أولاً'); closeAll(); current.lose(); }, 'blue small')));
}

export async function openAdmin() {
  const ok = await isCloudAdmin();
  if (!ok) {
    toast(t('cloudNoAdmin'));
    return;
  }
  closeAll();
  const box = el('div', { class: 'admin' });
  const pages = {
    'الطلبات': cloudOrdersPage,
    'البلاغات': cloudReportsPage,
    'المعاملات': cloudTransactionsPage,
    'الحظر والإعدادات': cloudModerationPage,
    'السحابة': cloudPage,
    'المراحل': levels,
  };
  let active = 'الطلبات';
  const draw = () => {
    box.replaceChildren(el('div', { class: 'tabs' }, Object.keys(pages).map((k) => btn(k, () => { active = k; draw(); }, `tab ${k === active ? 'selected' : ''}`))));
    const body = el('div');
    box.append(body, el('small', { class: 'note' }, 'متصل بـ Firebase Admin (Firestore + Cloud Functions).'));
    pages[active](body, draw);
  };
  draw();
  modal('Admin · ☁️', box);
}
