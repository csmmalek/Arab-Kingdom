import { HttpsError } from 'firebase-functions/v2/https';
import { GAME_DEFAULTS, isValidId } from './catalog.js';
import { requireAuth, assertNotBanned, serverTimestamp } from './db.js';

export async function createClan(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const settings = clanSettings(data);
  const {name, description, isOpen, minLevel, badge} = settings;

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
      isOpen, minLevel, badge,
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
    if(clan.isOpen === false) throw new HttpsError('failed-precondition','Clan is closed.');
    if((user.level||1)<(clan.minLevel||1)) throw new HttpsError('failed-precondition','Required level not reached.');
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
    assertNotBanned(user);
    const clanId = user.clanId;
    if (!clanId) return { ok: true, left: false };

    const clanRef = db.doc(`clans/${clanId}`);
    const memberRef = db.doc(`clans/${clanId}/members/${uid}`);
    const [clanSnap, memberSnap] = await Promise.all([tx.get(clanRef), tx.get(memberRef)]);

    if(clanSnap.exists && clanSnap.data().ownerUid===uid && (clanSnap.data().memberCount||1)>1) throw new HttpsError('failed-precondition','Transfer leadership before leaving.');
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

// Strict full settings payload: rejected instead of silently truncating user input.
export function clanSettings(data={}) {
 const name=typeof data.name==='string'?data.name.trim():'';
 const description=typeof data.description==='string'?data.description.trim():'';
 const minLevel=data.minLevel??1,badge=data.badge??0;
 if(name.length<3||name.length>32||description.length>200||!Number.isInteger(minLevel)||minLevel<1||minLevel>500||!Number.isInteger(badge)||badge<0||badge>5||(data.isOpen!==undefined&&typeof data.isOpen!=='boolean')) throw new HttpsError('invalid-argument','Invalid clan settings.');
 return {name,description,minLevel,badge,isOpen:data.isOpen!==false};
}
export async function updateClanSettings(db,auth,data={}) {
 const uid=requireAuth(auth),clanId=data.clanId;
 if(!isValidId(clanId))throw new HttpsError('invalid-argument','Invalid clan ID.');
 const settings=clanSettings(data);
 return db.runTransaction(async tx=>{
  const ref=db.doc(`clans/${clanId}`);
  const [clan,member,user]=await Promise.all([tx.get(ref),tx.get(db.doc(`clans/${clanId}/members/${uid}`)),tx.get(db.doc(`users/${uid}`))]);
  if(!user.exists)throw new HttpsError('failed-precondition','Profile not initialized.');assertNotBanned(user.data());
  if(!clan.exists||clan.data().ownerUid!==uid||!member.exists||member.data().role!=='leader')throw new HttpsError('permission-denied','Only clan leader can edit settings.');
  tx.update(ref,{...settings,updatedAt:serverTimestamp()});return {ok:true,clanId,...settings};
 });
}
export async function transferClanLeadership(db,auth,data={}) {
 const uid=requireAuth(auth),{clanId,targetUid}=data;
 if(!isValidId(clanId)||!isValidId(targetUid)||targetUid===uid)throw new HttpsError('invalid-argument','Invalid leadership target.');
 return db.runTransaction(async tx=>{
  const ref=db.doc(`clans/${clanId}`),actorRef=db.doc(`clans/${clanId}/members/${uid}`),targetRef=db.doc(`clans/${clanId}/members/${targetUid}`);
  const uRef=db.doc(`users/${uid}`),tRef=db.doc(`users/${targetUid}`);
  const [clan,actor,target,user,next]=await Promise.all([tx.get(ref),tx.get(actorRef),tx.get(targetRef),tx.get(uRef),tx.get(tRef)]);
  if(!user.exists)throw new HttpsError('failed-precondition','Profile not initialized.');assertNotBanned(user.data());
  if(!clan.exists||clan.data().ownerUid!==uid||!actor.exists||actor.data().role!=='leader')throw new HttpsError('permission-denied','Only clan leader can transfer leadership.');
  if(!target.exists||!next.exists||next.data().clanId!==clanId)throw new HttpsError('not-found','Target member not found.');assertNotBanned(next.data());
  tx.update(ref,{ownerUid:targetUid,updatedAt:serverTimestamp()});
  tx.update(actorRef,{role:'co',updatedAt:serverTimestamp()});tx.update(targetRef,{role:'leader',updatedAt:serverTimestamp()});
  tx.update(uRef,{clanRole:'co',updatedAt:serverTimestamp()});tx.update(tRef,{clanRole:'leader',updatedAt:serverTimestamp()});
  return {ok:true,clanId,ownerUid:targetUid};
 });
}

export async function requestClanJoin(db,auth,data={}) {
 const uid=requireAuth(auth),{clanId}=data;
 if(!isValidId(clanId))throw new HttpsError('invalid-argument','Invalid clan ID.');
 return db.runTransaction(async tx=>{
  const ref=db.doc(`clans/${clanId}/join_requests/${uid}`);
  const [user,clan,previous]=await Promise.all([tx.get(db.doc(`users/${uid}`)),tx.get(db.doc(`clans/${clanId}`)),tx.get(ref)]);
  if(!user.exists||!clan.exists)throw new HttpsError('not-found','Clan or profile not found.');
  const u=user.data(),c=clan.data();assertNotBanned(u);
  if(u.clanId)throw new HttpsError('failed-precondition','Leave current clan first.');
  if((u.level||1)<(c.minLevel||1))throw new HttpsError('failed-precondition','Required level not reached.');
  if((c.memberCount||0)>=GAME_DEFAULTS.maxClanMembers)throw new HttpsError('failed-precondition','Clan is full.');
  if(c.isOpen!==false)throw new HttpsError('failed-precondition','Join open clans directly.');
  if(previous.exists){if(previous.data().status==='pending')return {ok:true,clanId,pending:true};throw new HttpsError('failed-precondition','A request already exists for this clan.');}
  tx.set(ref,{uid,name:u.name||'Player',level:u.level||1,status:'pending',createdAt:serverTimestamp()});
  return {ok:true,clanId,pending:true};
 });
}
export async function reviewClanJoin(db,auth,data={}) {
 const uid=requireAuth(auth),{clanId,targetUid,decision}=data;
 if(!isValidId(clanId)||!isValidId(targetUid)||!['accepted','rejected'].includes(decision))throw new HttpsError('invalid-argument','Invalid join decision.');
 return db.runTransaction(async tx=>{
  const cRef=db.doc(`clans/${clanId}`),rRef=db.doc(`clans/${clanId}/join_requests/${targetUid}`),uRef=db.doc(`users/${targetUid}`),mRef=db.doc(`clans/${clanId}/members/${targetUid}`);
  const [clan,actor,adminUser,request,user,member]=await Promise.all([tx.get(cRef),tx.get(db.doc(`clans/${clanId}/members/${uid}`)),tx.get(db.doc(`users/${uid}`)),tx.get(rRef),tx.get(uRef),tx.get(mRef)]);
  if(!clan.exists||!request.exists)throw new HttpsError('not-found','Join request not found.');
  if(!adminUser.exists||!actor.exists||!['leader','co'].includes(actor.data().role))throw new HttpsError('permission-denied','Leader or co-leader required.');assertNotBanned(adminUser.data());
  const req=request.data();if(req.status!=='pending'){if(req.status===decision)return {ok:true,clanId,status:decision,deduplicated:true};throw new HttpsError('failed-precondition','Request already reviewed.');}
  if(decision==='accepted'){
   if(!user.exists)throw new HttpsError('not-found','Profile not found.');
   const u=user.data(),c=clan.data();assertNotBanned(u);
   if(u.clanId||member.exists)throw new HttpsError('failed-precondition','Player already belongs to a clan.');
   if((u.level||1)<(c.minLevel||1)||(c.memberCount||0)>=GAME_DEFAULTS.maxClanMembers)throw new HttpsError('failed-precondition','Clan requirements changed or clan is full.');
   tx.set(mRef,{uid:targetUid,name:u.name||'Player',avatar:u.avatar??3,frame:u.frame||'',role:'member',helped:u.helped||0,joinedAt:serverTimestamp(),updatedAt:serverTimestamp()});
   tx.update(cRef,{memberCount:(c.memberCount||0)+1,updatedAt:serverTimestamp()});
   tx.update(uRef,{clanId,clanRole:'member',updatedAt:serverTimestamp()});
  }
  tx.update(rRef,{status:decision,reviewedBy:uid,reviewedAt:serverTimestamp()});
  return {ok:true,clanId,status:decision};
 });
}
