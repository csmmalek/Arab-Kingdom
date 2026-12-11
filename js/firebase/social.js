// Friends, friend requests, and user blocking service
import { callFunction, getServices } from './client.js';
import { handleFirestoreError, OperationType } from './errors.js';

export const sendFriendRequest = (targetUid) => callFunction('sendFriendRequest', { targetUid });
export const respondFriendRequest = (requestId, action) => callFunction('respondFriendRequest', { requestId, action });
export const removeFriend = (friendUid) => callFunction('removeFriend', { friendUid });
export const blockUser = (targetUid, reason = '') => callFunction('blockUser', { targetUid, reason });
export const unblockUser = (targetUid) => callFunction('unblockUser', { targetUid });

export async function listFriends(limitN = 50) {
  const { fsMod, db, auth } = await getServices();
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = `users/${uid}/friends`;
  try {
    const q = fsMod.query(fsMod.collection(db, path), fsMod.limit(limitN));
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}

export async function listBlockedUsers(limitN = 50) {
  const { fsMod, db, auth } = await getServices();
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = `users/${uid}/blocks`;
  try {
    const q = fsMod.query(fsMod.collection(db, path), fsMod.limit(limitN));
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}

export async function listIncomingRequests(limitN = 30) {
  const { fsMod, db, auth } = await getServices();
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'friend_requests';
  try {
    const q = fsMod.query(
      fsMod.collection(db, path),
      fsMod.where('toUid', '==', uid),
      fsMod.where('status', '==', 'pending'),
      fsMod.orderBy('createdAt', 'desc'),
      fsMod.limit(limitN),
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}

export async function listOutgoingRequests(limitN = 30) {
  const { fsMod, db, auth } = await getServices();
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'friend_requests';
  try {
    const q = fsMod.query(
      fsMod.collection(db, path),
      fsMod.where('fromUid', '==', uid),
      fsMod.where('status', '==', 'pending'),
      fsMod.orderBy('createdAt', 'desc'),
      fsMod.limit(limitN),
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}

export async function listDiscoverablePlayers(limitN = 30) {
  const { fsMod, db, auth } = await getServices();
  if (!auth.currentUser) return [];
  const path = 'users';
  try {
    const q = fsMod.query(
      fsMod.collection(db, path),
      fsMod.where('banned', '==', false),
      fsMod.orderBy('stars', 'desc'),
      fsMod.limit(limitN),
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}
