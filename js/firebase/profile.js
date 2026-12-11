// Player profile cosmetic updates, leaderboard queries, and transaction inbox reads
import { getServices, callFunction } from './client.js';
import { handleFirestoreError, OperationType } from './errors.js';
import { sanitizeName } from './validators.js';

export async function syncProfileNow(name, avatar) {
  return callFunction('initPlayerProfile', { name, avatar });
}

export async function updateCosmeticProfile({ name, avatar, frame }) {
  const { fsMod, db, auth } = await getServices();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');

  const path = `users/${uid}`;
  const patch = {
    updatedAt: fsMod.serverTimestamp(),
  };
  if (name !== undefined) patch.name = sanitizeName(name);
  if (avatar !== undefined) patch.avatar = Math.max(0, Math.min(20, Math.trunc(Number(avatar) || 0)));
  if (frame !== undefined) patch.frame = String(frame || '').slice(0, 40);

  try {
    await fsMod.updateDoc(fsMod.doc(db, 'users', uid), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path, auth);
  }
}

export async function fetchLeaderboard(limitN = 30) {
  const { fsMod, db, auth } = await getServices();
  if (!auth.currentUser) return [];
  const path = 'users';
  try {
    const q = fsMod.query(
      fsMod.collection(db, path),
      fsMod.where('banned', '==', false),
      fsMod.orderBy('stars', 'desc'),
      fsMod.limit(Math.min(50, limitN)),
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}

export async function fetchMyTransactions(limitN = 30) {
  const { fsMod, db, auth } = await getServices();
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'transactions';
  try {
    const q = fsMod.query(
      fsMod.collection(db, path),
      fsMod.where('uid', '==', uid),
      fsMod.orderBy('createdAt', 'desc'),
      fsMod.limit(Math.min(50, limitN)),
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}
