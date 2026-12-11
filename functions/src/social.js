import { HttpsError } from 'firebase-functions/v2/https';
import { isValidId } from './catalog.js';
import { requireAuth, assertNotBanned, enforceRateLimit, serverTimestamp } from './db.js';

function requestDocId(fromUid, toUid) {
  return `${fromUid}__${toUid}`;
}

export async function sendFriendRequest(db, auth, data = {}, { nowMs = Date.now(), skipRateLimit = false } = {}) {
  const uid = requireAuth(auth);
  const targetUid = String(data.targetUid || '');
  if (!isValidId(targetUid) || targetUid === uid) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }

  await enforceRateLimit(db, uid, 'sendFriendRequest', {
    windowMs: 60_000,
    maxCalls: 15,
    minIntervalMs: 500,
    nowMs,
    skipRateLimit,
  });

  return db.runTransaction(async (tx) => {
    const [meSnap, targetSnap, blockedByTarget, blockedByMe, existingFriend, forwardReq, reverseReq] = await Promise.all([
      tx.get(db.doc(`users/${uid}`)),
      tx.get(db.doc(`users/${targetUid}`)),
      tx.get(db.doc(`users/${targetUid}/blocks/${uid}`)),
      tx.get(db.doc(`users/${uid}/blocks/${targetUid}`)),
      tx.get(db.doc(`users/${uid}/friends/${targetUid}`)),
      tx.get(db.doc(`friend_requests/${requestDocId(uid, targetUid)}`)),
      tx.get(db.doc(`friend_requests/${requestDocId(targetUid, uid)}`)),
    ]);

    if (!meSnap.exists) throw new HttpsError('failed-precondition', 'Profile not initialized.');
    assertNotBanned(meSnap.data());
    if (!targetSnap.exists) throw new HttpsError('not-found', 'Target player not found.');
    if (blockedByTarget.exists || blockedByMe.exists) {
      throw new HttpsError('permission-denied', 'Cannot send request to blocked user.');
    }
    if (existingFriend.exists) {
      throw new HttpsError('already-exists', 'Already friends.');
    }
    if (forwardReq.exists && forwardReq.data().status === 'pending') {
      return { ok: true, requestId: forwardReq.id, status: 'pending', deduplicated: true };
    }
    if (reverseReq.exists && reverseReq.data().status === 'pending') {
      throw new HttpsError('already-exists', 'Incoming request already exists from this player.');
    }

    const me = meSnap.data();
    const reqRef = db.doc(`friend_requests/${requestDocId(uid, targetUid)}`);
    tx.set(reqRef, {
      fromUid: uid,
      toUid: targetUid,
      fromName: me.name || 'Player',
      fromAvatar: me.avatar ?? 3,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, requestId: reqRef.id, status: 'pending' };
  });
}

export async function respondFriendRequest(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const requestId = String(data.requestId || '');
  const action = String(data.action || '');
  if (!isValidId(requestId) || !['accept', 'reject', 'cancel'].includes(action)) {
    throw new HttpsError('invalid-argument', 'Valid requestId and action are required.');
  }

  return db.runTransaction(async (tx) => {
    const reqRef = db.doc(`friend_requests/${requestId}`);
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists) throw new HttpsError('not-found', 'Friend request not found.');
    const req = reqSnap.data();
    if (req.status !== 'pending') {
      throw new HttpsError('failed-precondition', `Request is already ${req.status}.`);
    }

    if (action === 'cancel') {
      if (req.fromUid !== uid) throw new HttpsError('permission-denied', 'Only sender can cancel.');
      tx.update(reqRef, { status: 'cancelled', updatedAt: serverTimestamp() });
      return { ok: true, requestId, status: 'cancelled' };
    }

    if (req.toUid !== uid) {
      throw new HttpsError('permission-denied', 'Only recipient can accept or reject.');
    }

    if (action === 'reject') {
      tx.update(reqRef, { status: 'rejected', updatedAt: serverTimestamp() });
      return { ok: true, requestId, status: 'rejected' };
    }

    const [fromSnap, toSnap, blockA, blockB] = await Promise.all([
      tx.get(db.doc(`users/${req.fromUid}`)),
      tx.get(db.doc(`users/${req.toUid}`)),
      tx.get(db.doc(`users/${req.fromUid}/blocks/${req.toUid}`)),
      tx.get(db.doc(`users/${req.toUid}/blocks/${req.fromUid}`)),
    ]);

    if (!fromSnap.exists || !toSnap.exists) throw new HttpsError('not-found', 'Player not found.');
    assertNotBanned(toSnap.data());
    if (blockA.exists || blockB.exists) {
      throw new HttpsError('permission-denied', 'Cannot accept while blocked.');
    }

    const fromUser = fromSnap.data();
    const toUser = toSnap.data();

    tx.update(reqRef, { status: 'accepted', updatedAt: serverTimestamp() });
    tx.set(db.doc(`users/${req.toUid}/friends/${req.fromUid}`), {
      friendUid: req.fromUid,
      name: fromUser.name || 'Player',
      avatar: fromUser.avatar ?? 3,
      frame: fromUser.frame || '',
      createdAt: serverTimestamp(),
    });
    tx.set(db.doc(`users/${req.fromUid}/friends/${req.toUid}`), {
      friendUid: req.toUid,
      name: toUser.name || 'Player',
      avatar: toUser.avatar ?? 3,
      frame: toUser.frame || '',
      createdAt: serverTimestamp(),
    });

    return { ok: true, requestId, status: 'accepted' };
  });
}

export async function removeFriend(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const friendUid = String(data.friendUid || '');
  if (!isValidId(friendUid) || friendUid === uid) {
    throw new HttpsError('invalid-argument', 'Valid friendUid is required.');
  }
  await db.runTransaction(async (tx) => {
    tx.delete(db.doc(`users/${uid}/friends/${friendUid}`));
    tx.delete(db.doc(`users/${friendUid}/friends/${uid}`));
  });
  return { ok: true, friendUid };
}

export async function blockUser(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const targetUid = String(data.targetUid || '');
  const reason = String(data.reason || '').trim().slice(0, 200);
  if (!isValidId(targetUid) || targetUid === uid) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }

  await db.runTransaction(async (tx) => {
    const f1 = db.doc(`friend_requests/${requestDocId(uid, targetUid)}`);
    const f2 = db.doc(`friend_requests/${requestDocId(targetUid, uid)}`);
    const [s1, s2] = await Promise.all([tx.get(f1), tx.get(f2)]);

    tx.set(db.doc(`users/${uid}/blocks/${targetUid}`), {
      blockedUid: targetUid,
      reason,
      createdAt: serverTimestamp(),
    });
    tx.delete(db.doc(`users/${uid}/friends/${targetUid}`));
    tx.delete(db.doc(`users/${targetUid}/friends/${uid}`));
    if (s1.exists && s1.data().status === 'pending') {
      tx.update(f1, { status: 'cancelled', updatedAt: serverTimestamp() });
    }
    if (s2.exists && s2.data().status === 'pending') {
      tx.update(f2, { status: 'rejected', updatedAt: serverTimestamp() });
    }
  });
  return { ok: true, blockedUid: targetUid };
}

export async function unblockUser(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const targetUid = String(data.targetUid || '');
  if (!isValidId(targetUid) || targetUid === uid) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }
  await db.doc(`users/${uid}/blocks/${targetUid}`).delete();
  return { ok: true, unblockedUid: targetUid };
}
