import { HttpsError } from 'firebase-functions/v2/https';
import { GEM_PACK_MAP, isValidId, normalizePhone } from './catalog.js';
import {
  requireAuth,
  requireAdmin,
  requireRequestId,
  runIdempotentTx,
  makeTxRecord,
  serverTimestamp,
} from './db.js';

export async function createGemOrder(db, auth, data = {}, { nowMs = Date.now(), skipRateLimit = false } = {}) {
  const uid = requireAuth(auth);
  const requestId = requireRequestId(data);
  const packId = String(data.packId || '');
  const pack = GEM_PACK_MAP[packId];
  if (!pack) {
    throw new HttpsError('invalid-argument', 'Invalid gem pack ID.');
  }
  const phone = normalizePhone(data.phone);
  if (!phone) {
    throw new HttpsError('invalid-argument', 'Valid phone number is required.');
  }

  return runIdempotentTx(
    db,
    uid,
    'createGemOrder',
    requestId,
    async ({ tx, user }) => {
      const orderRef = db.collection('gem_orders').doc();
      const order = {
        uid,
        playerName: user.name || 'Player',
        phone,
        packId: pack.id,
        gems: pack.gems,
        usd: pack.usd,
        status: 'pending',
        requestId,
        adminNote: '',
        reviewedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(orderRef, order);

      // Also update private phone for user convenience
      tx.set(
        db.doc(`users/${uid}/private/info`),
        { uid, phone, updatedAt: serverTimestamp() },
        { merge: true },
      );

      const txRef = db.collection('transactions').doc();
      tx.set(
        txRef,
        makeTxRecord({
          uid,
          type: 'gem_order_created',
          deltaCoins: 0,
          deltaGems: 0,
          refId: orderRef.id,
          requestId,
          summary: `Gem order created (${pack.gems} gems / $${pack.usd.toFixed(2)})`,
        }),
      );

      return {
        response: {
          ok: true,
          orderId: orderRef.id,
          packId: pack.id,
          gems: pack.gems,
          usd: pack.usd,
          phone,
          status: 'pending',
        },
      };
    },
    skipRateLimit ? null : { windowMs: 600_000, maxCalls: 5, minIntervalMs: 3000, nowMs },
  );
}

export async function reviewGemOrder(db, auth, data = {}) {
  const adminUid = await requireAdmin(db, auth);
  const requestId = requireRequestId(data);
  const orderId = String(data.orderId || '');
  const decision = String(data.decision || '');
  const adminNote = String(data.adminNote || '').trim().slice(0, 240);

  if (!isValidId(orderId)) {
    throw new HttpsError('invalid-argument', 'Invalid orderId.');
  }
  if (!['approved', 'rejected'].includes(decision)) {
    throw new HttpsError('invalid-argument', 'Decision must be approved or rejected.');
  }

  const idemRef = db.doc(`idempotency/${adminUid}_reviewGemOrder_${requestId}`);
  const orderRef = db.doc(`gem_orders/${orderId}`);

  return db.runTransaction(async (tx) => {
    const idemSnap = await tx.get(idemRef);
    if (idemSnap.exists) {
      return { ...idemSnap.data().result, deduplicated: true };
    }

    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) {
      throw new HttpsError('not-found', 'Order not found.');
    }
    const order = orderSnap.data();
    if (order.status !== 'pending') {
      throw new HttpsError('failed-precondition', `Order already ${order.status}.`);
    }

    const buyerRef = db.doc(`users/${order.uid}`);
    const buyerSnap = await tx.get(buyerRef);
    if (!buyerSnap.exists) {
      throw new HttpsError('not-found', 'Buyer profile not found.');
    }
    const buyer = buyerSnap.data();

    let nextGems = buyer.gems || 0;
    if (decision === 'approved') {
      nextGems += order.gems;
      tx.update(buyerRef, {
        gems: nextGems,
        updatedAt: serverTimestamp(),
      });
    }

    tx.update(orderRef, {
      status: decision,
      adminNote,
      reviewedBy: adminUid,
      updatedAt: serverTimestamp(),
    });

    const txRef = db.collection('transactions').doc();
    tx.set(
      txRef,
      makeTxRecord({
        uid: order.uid,
        type: decision === 'approved' ? 'gem_order_approved' : 'gem_order_rejected',
        deltaCoins: 0,
        deltaGems: decision === 'approved' ? order.gems : 0,
        refId: orderId,
        requestId,
        summary:
          decision === 'approved'
            ? `Approved gem order #${orderId}: +${order.gems} gems`
            : `Rejected gem order #${orderId}${adminNote ? `: ${adminNote}` : ''}`,
      }),
    );

    const response = {
      ok: true,
      orderId,
      uid: order.uid,
      status: decision,
      gemsCredited: decision === 'approved' ? order.gems : 0,
      newGemsBalance: nextGems,
    };
    tx.set(idemRef, {
      uid: adminUid,
      action: 'reviewGemOrder',
      requestId,
      result: response,
      createdAt: serverTimestamp(),
    });
    return { ...response, deduplicated: false };
  });
}
