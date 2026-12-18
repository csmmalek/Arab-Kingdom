// Clans, membership, roles, and life-help service
import { callFunction, getServices } from './client.js';
import { handleFirestoreError, OperationType } from './errors.js';

export const createClan = ({ name, description = '', isOpen = true, minLevel=1, badge=0 }) =>
  callFunction('createClan', { name, description, isOpen, minLevel, badge });
export const joinClan = (clanId) => callFunction('joinClan', { clanId });
export const leaveClan = () => callFunction('leaveClan', {});
export const setClanMemberRole = (clanId, targetUid, role) =>
  callFunction('setClanMemberRole', { clanId, targetUid, role });
export const kickClanMember = (clanId, targetUid) =>
  callFunction('kickClanMember', { clanId, targetUid });
export const requestClanHelp = () => callFunction('requestClanHelp', {});
export const sendClanHelp = (clanId, helpId) => callFunction('sendClanHelp', { clanId, helpId });

export async function listClans(limitN = 30) {
  const { fsMod, db, auth } = await getServices();
  if (!auth.currentUser) return [];
  const path = 'clans';
  try {
    const q = fsMod.query(
      fsMod.collection(db, path),
      fsMod.orderBy('score', 'desc'),
      fsMod.limit(limitN),
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}

export async function getClanDetails(clanId) {
  const { fsMod, db, auth } = await getServices();
  if (!auth.currentUser || !clanId) return null;
  const path = `clans/${clanId}`;
  try {
    const snap = await fsMod.getDoc(fsMod.doc(db, 'clans', clanId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path, auth);
  }
}

export async function getClanMembers(clanId, limitN = 50) {
  const { fsMod, db, auth } = await getServices();
  if (!auth.currentUser || !clanId) return [];
  const path = `clans/${clanId}/members`;
  try {
    const q = fsMod.query(fsMod.collection(db, path), fsMod.limit(limitN));
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path, auth);
  }
}

export async function getClanHelpRequests(clanId, limitN = 20) {
  const { fsMod, db, auth } = await getServices();
  if (!auth.currentUser || !clanId) return [];
  const path = `clans/${clanId}/help_requests`;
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

export const updateClanSettings = data => callFunction('updateClanSettings',data);
export const transferClanLeadership = (clanId,targetUid) => callFunction('transferClanLeadership',{clanId,targetUid});
export const requestClanJoin=clanId=>callFunction('requestClanJoin',{clanId});
export const reviewClanJoin=(clanId,targetUid,decision)=>callFunction('reviewClanJoin',{clanId,targetUid,decision});
export async function getClanJoinRequests(clanId){
 const {fsMod,db}=await getServices();
 const q=fsMod.query(fsMod.collection(db,`clans/${clanId}/join_requests`),fsMod.where('status','==','pending'),fsMod.limit(50));
 const snap=await fsMod.getDocs(q);return snap.docs.map(d=>({id:d.id,...d.data()}));
}
