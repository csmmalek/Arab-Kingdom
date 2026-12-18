import {outbox} from './outbox.js';
// Server-authoritative economy operations & gem top-up order service
import { callFunction, getServices } from './client.js';
import { handleFirestoreError, OperationType } from './errors.js';
import { newRequestId, normalizePhone } from './validators.js';

export async function buyCoinPack(packIndex, requestId = newRequestId('coin')) {
  return callFunction('buyCoinPack', { packIndex, requestId });
}

export async function buyBooster({ boosterKey, bundle = false }, requestId = newRequestId('boost')) {
  return callFunction('buyBooster', { boosterKey, bundle, requestId });
}

export async function buyFrame(frameId, requestId = newRequestId('frame')) {
  return callFunction('buyFrame', { frameId, requestId });
}

export async function spinWheelServer(paid = false, requestId = newRequestId('wheel')) {
  return callFunction('spinWheel', { paid, requestId });
}

export async function openChestServer(chestType = 'daily_gift', requestId = newRequestId('chest')) {
  if(chestType==='daily_gift')return outbox.submit('daily',{chestType},requestId,new Date().toISOString().slice(0,10));
  return callFunction('openChest', { chestType, requestId });
}

export async function startLevelSessionServer(level) {
  return callFunction('startLevelSession', { level });
}

export async function recordLevelResult(
  { level, won, stars = 0, movesLeft = 0, lostLife = false, sessionId = '' },
  requestId = newRequestId('lvl'),
) {
  return outbox.submit('result',{level,won,stars,movesLeft,lostLife,sessionId},requestId);
}

export async function consumeInGameItem(kind, itemKey = '', requestId = newRequestId('use')) {
  return callFunction('consumeInGameItem', { kind, itemKey, requestId });
}

export async function createGemOrder({ packId, phone }, requestId = newRequestId('ord')) {
  const cleanPhone = normalizePhone(phone);
  if (!cleanPhone) {
    throw new Error('أدخل رقم هاتف صحيحاً (7 إلى 18 رقماً)');
  }
  return callFunction('createGemOrder', { packId, phone: cleanPhone, requestId });
}

export async function listMyGemOrders(limitN = 20) {
  const { fsMod, db, auth } = await getServices();
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'gem_orders';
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

export async function fetchSupportWhatsApp() {
  const { fsMod, db, auth } = await getServices();
  if (!auth.currentUser) return '';
  try {
    const snap = await fsMod.getDoc(fsMod.doc(db, 'app_config', 'public'));
    return snap.exists() ? String(snap.data()?.whatsappPhone || '') : '';
  } catch {
    return '';
  }
}
