// Real-time Global, Clan, and Private DM chat service
import { callFunction, getServices } from './client.js';
import { handleFirestoreError, OperationType } from './errors.js';
import { dmThreadId, validateChatText } from './validators.js';

export async function sendChatMessage({ channel, targetId = '', text = '', sticker = '', heart = false }) {
  return callFunction('sendChatMessage', {
    channel,
    targetId,
    text: validateChatText(text),
    sticker,
    heart,
  });
}

export async function listDmThreads(limitN = 20) {
  const { fsMod, db, auth } = await getServices();
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'dm_threads';
  try {
    const q = fsMod.query(
      fsMod.collection(db, path),
      fsMod.where('participants', 'array-contains', uid),
      fsMod.orderBy('updatedAt', 'desc'),
      fsMod.limit(limitN),
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}

export async function subscribeChat({ channel, targetId = '' }, onMessages, onError) {
  const { fsMod, db, auth } = await getServices();
  const uid = auth.currentUser?.uid;
  if (!uid) return () => {};

  let path = 'global_chat';
  if (channel === 'clan') {
    if (!targetId) return () => {};
    path = `clans/${targetId}/messages`;
  } else if (channel === 'dm') {
    if (!targetId) return () => {};
    path = `dm_threads/${dmThreadId(uid, targetId)}/messages`;
  }

  const q = fsMod.query(
    fsMod.collection(db, path),
    fsMod.orderBy('createdAt', 'desc'),
    fsMod.limit(60),
  );

  return fsMod.onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .reverse();
      onMessages(rows);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, path, auth);
    },
  );
}
