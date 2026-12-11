import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { isValidId, isValidRequestId } from './catalog.js';

export const DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || 'ai-studio-arabkingdom-7d0a2828-94bd-4185-af4d-40e8ae255b2a';

let cachedDb = null;

export function getDb() {
  if (cachedDb) return cachedDb;
  const app = getApps().length ? getApps()[0] : initializeApp();
  cachedDb = getFirestore(app, DATABASE_ID);
  return cachedDb;
}

export function serverTimestamp() {
  return FieldValue.serverTimestamp();
}

export function requireAuth(auth) {
  if (!auth?.uid || !isValidId(auth.uid)) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  return auth.uid;
}

export async function requireAdmin(db, auth) {
  const uid = requireAuth(auth);
  if (auth.token?.email_verified !== true) {
    throw new HttpsError('permission-denied', 'Verified email required for admin actions.');
  }
  const adminSnap = await db.doc(`admins/${uid}`).get();
  if (!adminSnap.exists) {
    throw new HttpsError('permission-denied', 'Admin privileges required.');
  }
  return uid;
}

export function assertNotBanned(userData, nowMs = Date.now()) {
  if (!userData) return;
  if (userData.banned === true) {
    const until = Number(userData.banUntil || 0);
    if (!until || until > nowMs) {
      throw new HttpsError('permission-denied', 'Account is banned.');
    }
  }
}

export function requireRequestId(data) {
  const requestId = data?.requestId;
  if (!isValidRequestId(requestId)) {
    throw new HttpsError('invalid-argument', 'Valid requestId is required.');
  }
  return requestId;
}

export function evaluateRateLimit(prevData, { windowMs = 60_000, maxCalls = 20, minIntervalMs = 0, nowMs = Date.now() } = {}) {
  const prev = prevData || {};
  const lastAtMs = Number(prev.lastAtMs || 0);
  if (minIntervalMs > 0 && lastAtMs > 0 && nowMs - lastAtMs < minIntervalMs) {
    throw new HttpsError('resource-exhausted', 'Rate limit exceeded. Please slow down.');
  }
  const windowStartMs = Number(prev.windowStartMs || 0);
  const inWindow = windowStartMs > 0 && nowMs - windowStartMs < windowMs;
  const count = inWindow ? Number(prev.count || 0) : 0;
  if (count >= maxCalls) {
    throw new HttpsError('resource-exhausted', 'Rate limit exceeded. Please slow down.');
  }
  return {
    windowStartMs: inWindow ? windowStartMs : nowMs,
    count: count + 1,
    lastAtMs: nowMs,
  };
}

export async function enforceRateLimit(db, uid, action, opts = {}) {
  if (opts.skipRateLimit) return;
  if (!isValidId(uid)) throw new HttpsError('unauthenticated', 'Invalid user ID.');
  const rateRef = db.doc(`rate_limits/${uid}_${action}`);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(rateRef);
    const next = evaluateRateLimit(snap.exists ? snap.data() : null, opts);
    tx.set(rateRef, {
      uid,
      action,
      ...next,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function runIdempotentTx(db, uid, action, requestId, handler, rateLimitOpts = null) {
  if (!isValidId(uid)) throw new HttpsError('unauthenticated', 'Invalid user ID.');
  if (!isValidRequestId(requestId)) throw new HttpsError('invalid-argument', 'Invalid requestId.');

  const idemRef = db.doc(`idempotency/${uid}_${action}_${requestId}`);
  const userRef = db.doc(`users/${uid}`);
  const rateRef = rateLimitOpts && !rateLimitOpts.skipRateLimit ? db.doc(`rate_limits/${uid}_${action}`) : null;

  return db.runTransaction(async (tx) => {
    const idemSnap = await tx.get(idemRef);
    if (idemSnap.exists) {
      const saved = idemSnap.data();
      if (saved?.result !== undefined) {
        return { ...saved.result, deduplicated: true };
      }
      throw new HttpsError('already-exists', 'Duplicate request.');
    }

    const [userSnap, rateSnap] = await Promise.all([
      tx.get(userRef),
      rateRef ? tx.get(rateRef) : Promise.resolve(null),
    ]);
    if (!userSnap.exists) {
      throw new HttpsError('failed-precondition', 'Player profile not initialized.');
    }

    const user = userSnap.data();
    assertNotBanned(user);

    let nextRate = null;
    if (rateRef) {
      nextRate = evaluateRateLimit(rateSnap?.exists ? rateSnap.data() : null, rateLimitOpts);
    }

    const outcome = await handler({ tx, userRef, user, idemRef });
    if (rateRef && nextRate) {
      tx.set(rateRef, {
        uid,
        action,
        ...nextRate,
        updatedAt: serverTimestamp(),
      });
    }
    tx.set(idemRef, {
      uid,
      action,
      requestId,
      result: outcome.response,
      createdAt: serverTimestamp(),
    });
    return { ...outcome.response, deduplicated: false };
  });
}

export function makeTxRecord({ uid, type, deltaCoins = 0, deltaGems = 0, refId = '', requestId = '', summary = '' }) {
  return {
    uid,
    type: String(type).slice(0, 40),
    deltaCoins: Math.trunc(Number(deltaCoins) || 0),
    deltaGems: Math.trunc(Number(deltaGems) || 0),
    refId: String(refId || '').slice(0, 128),
    requestId: String(requestId || '').slice(0, 80),
    summary: String(summary || '').slice(0, 200),
    createdAt: serverTimestamp(),
  };
}
