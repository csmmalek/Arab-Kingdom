import { HttpsError } from 'firebase-functions/v2/https';
import { isValidId } from './catalog.js';
import { requireAuth, requireAdmin, assertNotBanned, enforceRateLimit, serverTimestamp } from './db.js';

export async function submitReport(db, auth, data = {}, { nowMs = Date.now(), skipRateLimit = false } = {}) {
  const uid = requireAuth(auth);
  const targetUid = String(data.targetUid || '').trim();
  const context = String(data.context || 'support');
  const reason = String(data.reason || '').trim().slice(0, 500);

  if (targetUid && !isValidId(targetUid)) {
    throw new HttpsError('invalid-argument', 'Invalid targetUid.');
  }
  if (!['support', 'chat', 'player', 'order'].includes(context)) {
    throw new HttpsError('invalid-argument', 'Invalid report context.');
  }
  if (reason.length < 3) {
    throw new HttpsError('invalid-argument', 'Report reason must be at least 3 characters.');
  }

  const userSnap = await db.doc(`users/${uid}`).get();
  if (!userSnap.exists) throw new HttpsError('failed-precondition', 'Profile not initialized.');
  const user = userSnap.data();
  assertNotBanned(user);

  await enforceRateLimit(db, uid, 'submitReport', {
    windowMs: 600_000,
    maxCalls: 5,
    minIntervalMs: 3000,
    nowMs,
    skipRateLimit,
  });

  const ref = db.collection('reports').doc();
  await ref.set({
    reporterUid: uid,
    reporterName: user.name || 'Player',
    targetUid,
    context,
    reason,
    status: 'open',
    adminNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { ok: true, reportId: ref.id };
}

export async function resolveReport(db, auth, data = {}) {
  await requireAdmin(db, auth);
  const reportId = String(data.reportId || '');
  const status = String(data.status || '');
  const adminNote = String(data.adminNote || '').trim().slice(0, 240);

  if (!isValidId(reportId) || !['open', 'closed'].includes(status)) {
    throw new HttpsError('invalid-argument', 'Valid reportId and status required.');
  }
  const ref = db.doc(`reports/${reportId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Report not found.');

  await ref.update({ status, adminNote, updatedAt: serverTimestamp() });
  return { ok: true, reportId, status };
}

export async function banPlayer(db, auth, data = {}) {
  const adminUid = await requireAdmin(db, auth);
  const targetUid = String(data.targetUid || '');
  const reason = String(data.reason || '').trim().slice(0, 300);
  const hours = Math.max(0, Math.min(87600, Number(data.hours) || 0));

  if (!isValidId(targetUid) || targetUid === adminUid) {
    throw new HttpsError('invalid-argument', 'Valid targetUid (not self) is required.');
  }

  const ref = db.doc(`users/${targetUid}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Player not found.');

  const banUntil = hours > 0 ? Date.now() + hours * 3600_000 : 0;
  await ref.update({
    banned: true,
    banReason: reason,
    banUntil,
    updatedAt: serverTimestamp(),
  });
  return { ok: true, targetUid, banned: true, banUntil };
}

export async function unbanPlayer(db, auth, data = {}) {
  await requireAdmin(db, auth);
  const targetUid = String(data.targetUid || '');
  if (!isValidId(targetUid)) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }

  const ref = db.doc(`users/${targetUid}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Player not found.');

  await ref.update({
    banned: false,
    banReason: '',
    banUntil: 0,
    updatedAt: serverTimestamp(),
  });
  return { ok: true, targetUid, banned: false };
}

export async function updatePublicConfig(db, auth, data = {}) {
  await requireAdmin(db, auth);
  const whatsappPhone = String(data.whatsappPhone || '').replace(/[^\d]/g, '').slice(0, 18);
  if (whatsappPhone && whatsappPhone.length < 7) {
    throw new HttpsError('invalid-argument', 'Invalid WhatsApp phone number.');
  }
  await db.doc('app_config/public').set(
    {
      whatsappPhone,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  return { ok: true, whatsappPhone };
}
