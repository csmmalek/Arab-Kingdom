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

export async function runIdempotentTx(db, uid, action, requestId, handler) {
  if (!isValidId(uid)) throw new HttpsError('unauthenticated', 'Invalid user ID.');
  if (!isValidRequestId(requestId)) throw new HttpsError('invalid-argument', 'Invalid requestId.');

  const idemRef = db.doc(`idempotency/${uid}_${action}_${requestId}`);
  const userRef = db.doc(`users/${uid}`);

  return db.runTransaction(async (tx) => {
    const idemSnap = await tx.get(idemRef);
    if (idemSnap.exists) {
      const saved = idemSnap.data();
      if (saved?.result !== undefined) {
        return { ...saved.result, deduplicated: true };
      }
      throw new HttpsError('already-exists', 'Duplicate request.');
    }

    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) {
      throw new HttpsError('failed-precondition', 'Player profile not initialized.');
    }

    const user = userSnap.data();
    assertNotBanned(user);

    const outcome = await handler({ tx, userRef, user, idemRef });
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
