// Reports, moderation, transaction inbox, and admin order/ban management
import { callFunction, getServices } from './client.js';
import { handleFirestoreError, OperationType } from './errors.js';
import { newRequestId, validateReportReason } from './validators.js';

export async function submitReport({ targetUid = '', context = 'support', reason }) {
  const clean = validateReportReason(reason);
  if (!clean) throw new Error('أدخل سبب البلاغ (3 أحرف على الأقل)');
  return callFunction('submitReport', { targetUid, context, reason: clean });
}

export async function listMyReports(limitN = 20) {
  const { fsMod, db, auth } = await getServices();
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'reports';
  try {
    const q = fsMod.query(
      fsMod.collection(db, path),
      fsMod.where('reporterUid', '==', uid),
      fsMod.orderBy('createdAt', 'desc'),
      fsMod.limit(limitN),
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}

export async function adminListGemOrders(limitN = 40) {
  const { fsMod, db, auth } = await getServices();
  if (!auth.currentUser) return [];
  const path = 'gem_orders';
  try {
    const q = fsMod.query(
      fsMod.collection(db, path),
      fsMod.orderBy('createdAt', 'desc'),
      fsMod.limit(limitN),
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}

export async function adminReviewGemOrder({ orderId, decision, adminNote = '' }, requestId = newRequestId('rev')) {
  return callFunction('reviewGemOrder', { orderId, decision, adminNote, requestId });
}

export async function adminListReports(limitN = 40) {
  const { fsMod, db, auth } = await getServices();
  if (!auth.currentUser) return [];
  const path = 'reports';
  try {
    const q = fsMod.query(
      fsMod.collection(db, path),
      fsMod.orderBy('createdAt', 'desc'),
      fsMod.limit(limitN),
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}

export async function adminResolveReport({ reportId, status, adminNote = '' }) {
  return callFunction('resolveReport', { reportId, status, adminNote });
}

export async function adminBanPlayer({ targetUid, reason = '', hours = 24 }) {
  return callFunction('banPlayer', { targetUid, reason, hours });
}

export async function adminUnbanPlayer(targetUid) {
  return callFunction('unbanPlayer', { targetUid });
}

export async function adminUpdatePublicConfig({ whatsappPhone }) {
  return callFunction('updatePublicConfig', { whatsappPhone });
}

export async function adminListTransactions(limitN = 40) {
  const { fsMod, db, auth } = await getServices();
  if (!auth.currentUser) return [];
  const path = 'transactions';
  try {
    const q = fsMod.query(
      fsMod.collection(db, path),
      fsMod.orderBy('createdAt', 'desc'),
      fsMod.limit(limitN),
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}
