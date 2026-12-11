import { HttpsError } from 'firebase-functions/v2/https';
import { isValidId } from './catalog.js';
import { requireAuth, assertNotBanned, enforceRateLimit, serverTimestamp } from './db.js';

export function dmThreadId(uidA, uidB) {
  return [uidA, uidB].sort().join('_');
}

export async function sendChatMessage(db, auth, data = {}, { nowMs = Date.now(), skipRateLimit = false } = {}) {
  const uid = requireAuth(auth);
  const channel = String(data.channel || '');
  const targetId = String(data.targetId || '');
  const text = String(data.text || '').trim().slice(0, 240);
  const sticker = String(data.sticker || '').trim().slice(0, 40);
  const heart = data.heart === true;

  if (!['global', 'clan', 'dm'].includes(channel)) {
    throw new HttpsError('invalid-argument', 'Channel must be global, clan, or dm.');
  }
  if (!text && !sticker && !heart) {
    throw new HttpsError('invalid-argument', 'Message cannot be empty.');
  }
  if (sticker && !/^[a-zA-Z0-9_-]+$/.test(sticker)) {
    throw new HttpsError('invalid-argument', 'Invalid sticker ID.');
  }

  const userSnap = await db.doc(`users/${uid}`).get();
  if (!userSnap.exists) throw new HttpsError('failed-precondition', 'Profile not initialized.');
  const user = userSnap.data();
  assertNotBanned(user);

  await enforceRateLimit(db, uid, 'sendChatMessage', {
    windowMs: 60_000,
    maxCalls: 25,
    minIntervalMs: 700,
    nowMs,
    skipRateLimit,
  });

  const payload = {
    uid,
    name: user.name || 'Player',
    avatar: user.avatar ?? 3,
    frame: user.frame || '',
    text,
    sticker,
    heart,
    sys: false,
    createdAt: serverTimestamp(),
  };

  if (channel === 'global') {
    const ref = db.collection('global_chat').doc();
    await ref.set(payload);
    return { ok: true, channel, messageId: ref.id };
  }

  if (channel === 'clan') {
    const clanId = targetId || user.clanId;
    if (!isValidId(clanId)) throw new HttpsError('failed-precondition', 'Not in a clan.');
    const memberSnap = await db.doc(`clans/${clanId}/members/${uid}`).get();
    if (!memberSnap.exists) throw new HttpsError('permission-denied', 'Not a member of this clan.');
    const ref = db.collection(`clans/${clanId}/messages`).doc();
    await ref.set(payload);
    return { ok: true, channel, clanId, messageId: ref.id };
  }

  // Private DM
  if (!isValidId(targetId) || targetId === uid) {
    throw new HttpsError('invalid-argument', 'Valid recipient uid is required.');
  }
  const [targetSnap, blockA, blockB] = await Promise.all([
    db.doc(`users/${targetId}`).get(),
    db.doc(`users/${uid}/blocks/${targetId}`).get(),
    db.doc(`users/${targetId}/blocks/${uid}`).get(),
  ]);
  if (!targetSnap.exists) throw new HttpsError('not-found', 'Recipient not found.');
  if (blockA.exists || blockB.exists) {
    throw new HttpsError('permission-denied', 'Direct messaging is blocked between these users.');
  }

  const threadId = dmThreadId(uid, targetId);
  const threadRef = db.doc(`dm_threads/${threadId}`);
  const msgRef = db.collection(`dm_threads/${threadId}/messages`).doc();
  const participants = [uid, targetId].sort();

  await db.runTransaction(async (tx) => {
    const tSnap = await tx.get(threadRef);
    const preview = text || (sticker ? `[${sticker}]` : '❤️');
    if (!tSnap.exists) {
      tx.set(threadRef, {
        participants,
        lastText: preview.slice(0, 240),
        lastSenderUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      tx.update(threadRef, {
        lastText: preview.slice(0, 240),
        lastSenderUid: uid,
        updatedAt: serverTimestamp(),
      });
    }
    tx.set(msgRef, payload);
  });

  return { ok: true, channel: 'dm', threadId, messageId: msgRef.id };
}
