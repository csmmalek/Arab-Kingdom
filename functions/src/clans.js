import { HttpsError } from 'firebase-functions/v2/https';
import { GAME_DEFAULTS, isValidId } from './catalog.js';
import { requireAuth, assertNotBanned, serverTimestamp } from './db.js';

export async function createClan(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const name = String(data.name || '').trim().slice(0, 32);
  const description = String(data.description || '').trim().slice(0, 200);
  const isOpen = data.isOpen !== false;

  if (name.length < 2) {
    throw new HttpsError('invalid-argument', 'Clan name must be at least 2 characters.');
  }

  return db.runTransaction(async (tx) => {
    const userRef = db.doc(`users/${uid}`);
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) throw new HttpsError('failed-precondition', 'Profile not initialized.');
    const user = userSnap.data();
    assertNotBanned(user);
    if (user.clanId) {
      throw new HttpsError('failed-precondition', 'Leave current clan before creating a new one.');
    }

    const clanRef = db.collection('clans').doc();
    const memberRef = db.doc(`clans/${clanRef.id}/members/${uid}`);
    tx.set(clanRef, {
      name,
      description,
      ownerUid: uid,
      score: 0,
      memberCount: 1,
      isOpen,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    tx.set(memberRef, {
      uid,
      name: user.name || 'Player',
      avatar: user.avatar ?? 3,
      frame: user.frame || '',
      role: 'leader',
      helped: user.helped || 0,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    tx.update(userRef, {
      clanId: clanRef.id,
      clanRole: 'leader',
      updatedAt: serverTimestamp(),
    });
    return { ok: true, clanId: clanRef.id, name, role: 'leader' };
  });
}

export async function joinClan(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const clanId = String(data.clanId || '');
  if (!isValidId(clanId)) {
    throw new HttpsError('invalid-argument', 'Valid clanId is required.');
  }

  return db.runTransaction(async (tx) => {
    const userRef = db.doc(`users/${uid}`);
    const clanRef = db.doc(`clans/${clanId}`);
    const memberRef = db.doc(`clans/${clanId}/members/${uid}`);
    const [userSnap, clanSnap, memberSnap] = await Promise.all([
      tx.get(userRef),
      tx.get(clanRef),
      tx.get(memberRef),
    ]);

    if (!userSnap.exists) throw new HttpsError('failed-precondition', 'Profile not initialized.');
    const user = userSnap.data();
    assertNotBanned(user);
    if (!clanSnap.exists) throw new HttpsError('not-found', 'Clan not found.');
    const clan = clanSnap.data();
    if (user.clanId && user.clanId !== clanId) {
      throw new HttpsError('failed-precondition', 'Leave your current clan first.');
    }
    if (memberSnap.exists) {
      return { ok: true, clanId, role: memberSnap.data().role, alreadyMember: true };
    }
    if ((clan.memberCount || 0) >= GAME_DEFAULTS.maxClanMembers) {
      throw new HttpsError('failed-precondition', 'Clan is full.');
    }

    tx.set(memberRef, {
      uid,
      name: user.name || 'Player',
      avatar: user.avatar ?? 3,
      frame: user.frame || '',
      role: 'member',
      helped: user.helped || 0,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    tx.update(clanRef, {
      memberCount: (clan.memberCount || 0) + 1,
      updatedAt: serverTimestamp(),
    });
    tx.update(userRef, {
      clanId,
      clanRole: 'member',
      updatedAt: serverTimestamp(),
    });
    return { ok: true, clanId, role: 'member' };
  });
}

export async function leaveClan(db, auth) {
  const uid = requireAuth(auth);
  return db.runTransaction(async (tx) => {
    const userRef = db.doc(`users/${uid}`);
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) throw new HttpsError('failed-precondition', 'Profile not initialized.');
    const user = userSnap.data();
    const clanId = user.clanId;
    if (!clanId) return { ok: true, left: false };

    const clanRef = db.doc(`clans/${clanId}`);
    const memberRef = db.doc(`clans/${clanId}/members/${uid}`);
    const [clanSnap, memberSnap] = await Promise.all([tx.get(clanRef), tx.get(memberRef)]);

    tx.update(userRef, { clanId: '', clanRole: '', updatedAt: serverTimestamp() });
    if (memberSnap.exists) tx.delete(memberRef);

    if (clanSnap.exists) {
      const nextCount = Math.max(0, (clanSnap.data().memberCount || 1) - 1);
      if (nextCount === 0) {
        tx.delete(clanRef);
      } else {
        tx.update(clanRef, { memberCount: nextCount, updatedAt: serverTimestamp() });
      }
    }
    return { ok: true, clanId, left: true };
  });
}

export async function setClanMemberRole(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const clanId = String(data.clanId || '');
  const targetUid = String(data.targetUid || '');
  const role = String(data.role || '');

  if (!isValidId(clanId) || !isValidId(targetUid) || !['co', 'member'].includes(role)) {
    throw new HttpsError('invalid-argument', 'Valid clanId, targetUid, and role are required.');
  }
  if (targetUid === uid) {
    throw new HttpsError('invalid-argument', 'Cannot change your own role.');
  }

  return db.runTransaction(async (tx) => {
    const actorSnap = await tx.get(db.doc(`clans/${clanId}/members/${uid}`));
    const targetRef = db.doc(`clans/${clanId}/members/${targetUid}`);
    const targetSnap = await tx.get(targetRef);
    if (!actorSnap.exists || actorSnap.data().role !== 'leader') {
      throw new HttpsError('permission-denied', 'Only clan leader can manage roles.');
    }
    if (!targetSnap.exists) {
      throw new HttpsError('not-found', 'Target member not found.');
    }
    tx.update(targetRef, { role, updatedAt: serverTimestamp() });
    tx.update(db.doc(`users/${targetUid}`), { clanRole: role, updatedAt: serverTimestamp() });
    return { ok: true, clanId, targetUid, role };
  });
}

export async function kickClanMember(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const clanId = String(data.clanId || '');
  const targetUid = String(data.targetUid || '');

  if (!isValidId(clanId) || !isValidId(targetUid) || targetUid === uid) {
    throw new HttpsError('invalid-argument', 'Valid clanId and targetUid are required.');
  }

  return db.runTransaction(async (tx) => {
    const clanRef = db.doc(`clans/${clanId}`);
    const [clanSnap, actorSnap, targetSnap] = await Promise.all([
      tx.get(clanRef),
      tx.get(db.doc(`clans/${clanId}/members/${uid}`)),
      tx.get(db.doc(`clans/${clanId}/members/${targetUid}`)),
    ]);

    if (!clanSnap.exists) throw new HttpsError('not-found', 'Clan not found.');
    if (!actorSnap.exists || !['leader', 'co'].includes(actorSnap.data().role)) {
      throw new HttpsError('permission-denied', 'Leader or co-leader required.');
    }
    if (!targetSnap.exists) throw new HttpsError('not-found', 'Member not found.');
    const actorRole = actorSnap.data().role;
    const targetRole = targetSnap.data().role;
    if (targetRole === 'leader' || (actorRole === 'co' && targetRole === 'co')) {
      throw new HttpsError('permission-denied', 'Insufficient rank to kick this member.');
    }

    tx.delete(db.doc(`clans/${clanId}/members/${targetUid}`));
    tx.update(db.doc(`users/${targetUid}`), { clanId: '', clanRole: '', updatedAt: serverTimestamp() });
    tx.update(clanRef, {
      memberCount: Math.max(0, (clanSnap.data().memberCount || 1) - 1),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, clanId, kickedUid: targetUid };
  });
}

export async function requestClanHelp(db, auth) {
  const uid = requireAuth(auth);
  return db.runTransaction(async (tx) => {
    const userSnap = await tx.get(db.doc(`users/${uid}`));
    if (!userSnap.exists) throw new HttpsError('failed-precondition', 'Profile not initialized.');
    const user = userSnap.data();
    assertNotBanned(user);
    if (!user.clanId) throw new HttpsError('failed-precondition', 'Join a clan first.');
    const memberSnap = await tx.get(db.doc(`clans/${user.clanId}/members/${uid}`));
    if (!memberSnap.exists) throw new HttpsError('permission-denied', 'Not a clan member.');

    const helpRef = db.collection(`clans/${user.clanId}/help_requests`).doc();
    tx.set(helpRef, {
      uid,
      name: user.name || 'Player',
      receivedCount: 0,
      maxHelpers: 5,
      helperUids: [],
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, clanId: user.clanId, helpId: helpRef.id };
  });
}

export async function sendClanHelp(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const clanId = String(data.clanId || '');
  const helpId = String(data.helpId || '');
  if (!isValidId(clanId) || !isValidId(helpId)) {
    throw new HttpsError('invalid-argument', 'Valid clanId and helpId are required.');
  }

  return db.runTransaction(async (tx) => {
    const clanRef = db.doc(`clans/${clanId}`);
    const helpRef = db.doc(`clans/${clanId}/help_requests/${helpId}`);
    const donorUserRef = db.doc(`users/${uid}`);
    const donorMemberRef = db.doc(`clans/${clanId}/members/${uid}`);

    const [clanSnap, helpSnap, donorUserSnap, donorMemberSnap] = await Promise.all([
      tx.get(clanRef),
      tx.get(helpRef),
      tx.get(donorUserRef),
      tx.get(donorMemberRef),
    ]);

    if (!clanSnap.exists || !helpSnap.exists) throw new HttpsError('not-found', 'Help request not found.');
    if (!donorUserSnap.exists || !donorMemberSnap.exists) {
      throw new HttpsError('permission-denied', 'Must be a member of this clan.');
    }
    const donor = donorUserSnap.data();
    assertNotBanned(donor);

    const help = helpSnap.data();
    if (help.uid === uid) throw new HttpsError('invalid-argument', 'Cannot help yourself.');
    if (help.status !== 'open') throw new HttpsError('failed-precondition', 'Help request already fulfilled.');
    const helpers = Array.isArray(help.helperUids) ? [...help.helperUids] : [];
    if (helpers.includes(uid)) throw new HttpsError('already-exists', 'Already helped this request.');
    if (helpers.length >= (help.maxHelpers || 5)) {
      throw new HttpsError('failed-precondition', 'Help request already reached limit.');
    }

    const reqUserRef = db.doc(`users/${help.uid}`);
    const reqUserSnap = await tx.get(reqUserRef);

    helpers.push(uid);
    const nextCount = helpers.length;
    const nextStatus = nextCount >= (help.maxHelpers || 5) ? 'fulfilled' : 'open';

    tx.update(helpRef, {
      helperUids: helpers,
      receivedCount: nextCount,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    tx.update(donorUserRef, { helped: (donor.helped || 0) + 1, updatedAt: serverTimestamp() });
    tx.update(donorMemberRef, {
      helped: (donorMemberSnap.data().helped || 0) + 1,
      updatedAt: serverTimestamp(),
    });
    tx.update(clanRef, { score: (clanSnap.data().score || 0) + 2, updatedAt: serverTimestamp() });

    if (reqUserSnap.exists) {
      const reqUser = reqUserSnap.data();
      const nextLives = Math.min(GAME_DEFAULTS.maxLives, (reqUser.lives || 0) + 1);
      tx.update(reqUserRef, {
        lives: nextLives,
        lifeAt: nextLives >= GAME_DEFAULTS.maxLives ? 0 : reqUser.lifeAt || 0,
        updatedAt: serverTimestamp(),
      });
    }

    return { ok: true, clanId, helpId, receivedCount: nextCount, status: nextStatus };
  });
}
