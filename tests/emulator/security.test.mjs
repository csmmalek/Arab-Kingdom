import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import * as fsClient from '../../functions/node_modules/firebase/firestore/dist/index.mjs';
import { initializeApp as initAdminApp, deleteApp as deleteAdminApp, getApps as getAdminApps } from '../../functions/node_modules/firebase-admin/lib/app/index.js';
import { getFirestore as getAdminFirestore } from '../../functions/node_modules/firebase-admin/lib/firestore/index.js';
import * as economy from '../../functions/src/economy.js';
import * as orders from '../../functions/src/orders.js';
import * as social from '../../functions/src/social.js';
import * as clans from '../../functions/src/clans.js';
import * as chat from '../../functions/src/chat.js';

const requireFromFunctions = createRequire(new URL('../../functions/package.json', import.meta.url));
const { initializeTestEnvironment, assertFails, assertSucceeds } = requireFromFunctions('@firebase/rules-unit-testing');

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'cybernetic-arc-w4cnq';
const RULES_PATH = new URL('../../firestore.rules', import.meta.url);

function parseEmulatorHost(raw, fallbackHost = '127.0.0.1', fallbackPort = 8081) {
  if (!raw) return { host: fallbackHost, port: fallbackPort };
  const idx = raw.lastIndexOf(':');
  return {
    host: raw.slice(0, idx),
    port: Number(raw.slice(idx + 1)) || fallbackPort,
  };
}

let testEnv = null;
let adminApp = null;
let adminDb = null;

const authOf = (uid, { email = `${uid}@example.com`, verified = true } = {}) => ({
  uid,
  token: {
    email,
    email_verified: verified,
    firebase: { sign_in_provider: 'password' },
  },
});

before(async () => {
  const hostPort = parseEmulatorHost(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1', 8081);
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    process.env.FIRESTORE_EMULATOR_HOST = `${hostPort.host}:${hostPort.port}`;
  }

  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: hostPort.host,
      port: hostPort.port,
      rules,
    },
  });

  adminApp = getAdminApps().find((a) => a.name === 'emulator-test') || initAdminApp({ projectId: PROJECT_ID }, 'emulator-test');
  adminDb = getAdminFirestore(adminApp);
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
  if (adminApp) await deleteAdminApp(adminApp);
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

test('1. Emulator: منع تعديل الرصيد والمستوى وصلاحيات المسؤول من العميل (مع السماح بالتحديث التجميلي فقط)', async () => {
  const aliceAuth = authOf('alice_uid');
  const bobAuth = authOf('bob_uid');
  await economy.initPlayerProfile(adminDb, aliceAuth, { name: 'Alice' });
  await economy.initPlayerProfile(adminDb, bobAuth, { name: 'Bob' });

  const aliceDb = testEnv.authenticatedContext('alice_uid', { email_verified: true }).firestore();
  const unauthDb = testEnv.unauthenticatedContext().firestore();

  // Unauthenticated cannot read or write profiles
  await assertFails(fsClient.getDoc(fsClient.doc(unauthDb, 'users/alice_uid')));

  // Alice cannot inflate her own coins, gems, stars, level, lives, frames, boosters, or banned
  for (const forbiddenPatch of [
    { coins: 999999 },
    { gems: 9999 },
    { stars: 500 },
    { level: 200 },
    { lives: 99 },
    { banned: false, clanRole: 'leader' },
    { frames: ['royal_amethyst'] },
    { boosters: { hammer: 99, arrow: 2, cannon: 2, shuffle: 3 } },
  ]) {
    await assertFails(
      fsClient.updateDoc(fsClient.doc(aliceDb, 'users/alice_uid'), {
        ...forbiddenPatch,
        updatedAt: fsClient.serverTimestamp(),
      }),
    );
  }

  // Alice cannot grant herself admin role, write idempotency/rate_limits/level_sessions, or update Bob's profile
  await assertFails(fsClient.setDoc(fsClient.doc(aliceDb, 'admins/alice_uid'), { role: 'admin' }));
  await assertFails(fsClient.setDoc(fsClient.doc(aliceDb, 'idempotency/fake_lock'), { uid: 'alice_uid' }));
  await assertFails(fsClient.setDoc(fsClient.doc(aliceDb, 'rate_limits/fake_rl'), { count: 0 }));
  await assertFails(fsClient.setDoc(fsClient.doc(aliceDb, 'level_sessions/fake_sess'), { uid: 'alice_uid', status: 'active' }));
  await assertFails(
    fsClient.updateDoc(fsClient.doc(aliceDb, 'users/bob_uid'), {
      name: 'HackedBob',
      updatedAt: fsClient.serverTimestamp(),
    }),
  );

  // Alice CAN update her own cosmetic name and avatar with serverTimestamp
  await assertSucceeds(
    fsClient.updateDoc(fsClient.doc(aliceDb, 'users/alice_uid'), {
      name: 'PrincessAlice',
      avatar: 5,
      frame: '',
      updatedAt: fsClient.serverTimestamp(),
    }),
  );
  // Equipping an unowned frame fails
  await assertFails(
    fsClient.updateDoc(fsClient.doc(aliceDb, 'users/alice_uid'), {
      frame: 'gold_crown',
      updatedAt: fsClient.serverTimestamp(),
    }),
  );
});

test('2. Emulator: خصوصية الرسائل الخاصة وأرقام الهواتف والمعاملات والبلاغات والتحقق من البريد للمسؤول', async () => {
  const aliceAuth = authOf('alice_uid');
  const bobAuth = authOf('bob_uid');
  const charlieAuth = authOf('charlie_uid');
  const adminAuth = authOf('admin_uid', { verified: true });

  await economy.initPlayerProfile(adminDb, aliceAuth, { name: 'Alice' });
  await economy.initPlayerProfile(adminDb, bobAuth, { name: 'Bob' });
  await economy.initPlayerProfile(adminDb, charlieAuth, { name: 'Charlie' });
  await adminDb.doc('admins/admin_uid').set({ role: 'admin' });
  await adminDb.doc('admins/bob_uid').set({ role: 'admin' }); // even if bob had marker, unverified context below must be denied!

  const ord = await orders.createGemOrder(adminDb, aliceAuth, {
    packId: 'gems-2500',
    phone: '+966501112233',
    requestId: 'emu_ord_1',
  });
  const dm = await chat.sendChatMessage(adminDb, aliceAuth, {
    channel: 'dm',
    targetId: 'bob_uid',
    text: 'سر خاص بيننا',
  });
  await adminDb.doc('reports/rep_alice').set({
    reporterUid: 'alice_uid',
    reporterName: 'Alice',
    targetUid: 'charlie_uid',
    context: 'chat',
    reason: 'مخالفة',
    status: 'open',
    adminNote: '',
    createdAt: fsClient.serverTimestamp(),
    updatedAt: fsClient.serverTimestamp(),
  });

  const aliceDb = testEnv.authenticatedContext('alice_uid', { email_verified: true }).firestore();
  const bobDb = testEnv.authenticatedContext('bob_uid', { email_verified: true }).firestore();
  const bobUnverifiedAdminDb = testEnv.authenticatedContext('bob_uid', { email_verified: false }).firestore();
  const charlieDb = testEnv.authenticatedContext('charlie_uid', { email_verified: true }).firestore();
  const adminDbClient = testEnv.authenticatedContext('admin_uid', { email_verified: true }).firestore();

  // Phone PII in private/info and gem_orders: Alice & verified admin can read; Bob & Charlie CANNOT
  await assertSucceeds(fsClient.getDoc(fsClient.doc(aliceDb, 'users/alice_uid/private/info')));
  await assertFails(fsClient.getDoc(fsClient.doc(bobDb, 'users/alice_uid/private/info')));
  await assertFails(fsClient.getDoc(fsClient.doc(charlieDb, `gem_orders/${ord.orderId}`)));
  await assertFails(fsClient.getDoc(fsClient.doc(bobUnverifiedAdminDb, `gem_orders/${ord.orderId}`)));
  await assertSucceeds(fsClient.getDoc(fsClient.doc(aliceDb, `gem_orders/${ord.orderId}`)));
  await assertSucceeds(fsClient.getDoc(fsClient.doc(adminDbClient, `gem_orders/${ord.orderId}`)));
  // Client cannot directly update/approve gem_orders
  await assertFails(fsClient.updateDoc(fsClient.doc(adminDbClient, `gem_orders/${ord.orderId}`), { status: 'approved' }));

  // Private DM: Alice & Bob can read, Charlie CANNOT
  await assertSucceeds(fsClient.getDoc(fsClient.doc(aliceDb, `dm_threads/${dm.threadId}/messages/${dm.messageId}`)));
  await assertSucceeds(fsClient.getDoc(fsClient.doc(bobDb, `dm_threads/${dm.threadId}/messages/${dm.messageId}`)));
  await assertFails(fsClient.getDoc(fsClient.doc(charlieDb, `dm_threads/${dm.threadId}/messages/${dm.messageId}`)));

  // Transactions inbox: Alice can query her own, Bob CANNOT query Alice's
  await assertSucceeds(
    fsClient.getDocs(
      fsClient.query(
        fsClient.collection(aliceDb, 'transactions'),
        fsClient.where('uid', '==', 'alice_uid'),
      ),
    ),
  );
  await assertFails(
    fsClient.getDocs(
      fsClient.query(
        fsClient.collection(bobDb, 'transactions'),
        fsClient.where('uid', '==', 'alice_uid'),
      ),
    ),
  );

  // Reports: reporter & verified admin can read, third party cannot
  await assertSucceeds(fsClient.getDoc(fsClient.doc(aliceDb, 'reports/rep_alice')));
  await assertSucceeds(fsClient.getDoc(fsClient.doc(adminDbClient, 'reports/rep_alice')));
  await assertFails(fsClient.getDoc(fsClient.doc(charlieDb, 'reports/rep_alice')));
});

test('3. Emulator: منع تكرار مكافأة المرحلة أو الموافقة المكررة على الشحن عبر معاملات Emulator الحقيقية', async () => {
  const aliceAuth = authOf('alice_uid');
  const bobAuth = authOf('bob_uid');
  const adminAuth = authOf('admin_uid', { verified: true });

  await economy.initPlayerProfile(adminDb, aliceAuth, { name: 'Alice' });
  await economy.initPlayerProfile(adminDb, bobAuth, { name: 'Bob' });
  await adminDb.doc('admins/admin_uid').set({ role: 'admin' });

  const t0 = 10_000_000;
  // Cannot start level 2 before beating level 1
  await assert.rejects(
    economy.startLevelSession(adminDb, aliceAuth, { level: 2 }, { nowMs: t0 }),
    /Cannot skip locked levels/,
  );

  const sess = await economy.startLevelSession(adminDb, aliceAuth, { level: 1 }, { nowMs: t0 + 1000 });
  const bobDb = testEnv.authenticatedContext('bob_uid', { email_verified: true }).firestore();

  // Bob cannot read or mutate Alice's server level_session via Firestore rules
  await assertFails(fsClient.getDoc(fsClient.doc(bobDb, `level_sessions/${sess.sessionId}`)));
  await assertFails(fsClient.updateDoc(fsClient.doc(bobDb, `level_sessions/${sess.sessionId}`), { status: 'active' }));

  // Settle session once
  const res = await economy.recordLevelResult(
    adminDb,
    aliceAuth,
    { level: 1, won: true, movesLeft: 8, sessionId: sess.sessionId, requestId: 'emu_win_1' },
    { nowMs: t0 + 10_000 },
  );
  assert.equal(res.wallet.level, 2);
  assert.equal(res.wallet.coins, 2000 + 50 + 40);

  // Replay with a brand-new requestId MUST fail
  await assert.rejects(
    economy.recordLevelResult(
      adminDb,
      aliceAuth,
      { level: 1, won: true, movesLeft: 8, sessionId: sess.sessionId, requestId: 'emu_win_replay' },
      { nowMs: t0 + 20_000 },
    ),
    /already settled/,
  );

  // Gem order approval happens strictly once
  const ord = await orders.createGemOrder(adminDb, aliceAuth, {
    packId: 'gems-1000',
    phone: '+966501112233',
    requestId: 'emu_ord_dup_1',
  });
  const rev = await orders.reviewGemOrder(adminDb, adminAuth, {
    orderId: ord.orderId,
    decision: 'approved',
    requestId: 'emu_rev_1',
  });
  assert.equal(rev.newGemsBalance, 1050);

  await assert.rejects(
    orders.reviewGemOrder(adminDb, adminAuth, {
      orderId: ord.orderId,
      decision: 'approved',
      requestId: 'emu_rev_2',
    }),
    /already approved/,
  );
});

test('4. Emulator: صلاحيات الكلان والأصدقاء والحظر', async () => {
  const aliceAuth = authOf('alice_uid');
  const bobAuth = authOf('bob_uid');
  const charlieAuth = authOf('charlie_uid');

  await economy.initPlayerProfile(adminDb, aliceAuth, { name: 'Alice' });
  await economy.initPlayerProfile(adminDb, bobAuth, { name: 'Bob' });
  await economy.initPlayerProfile(adminDb, charlieAuth, { name: 'Charlie' });

  // Create clan with Alice, send clan message & help request
  const clan = await clans.createClan(adminDb, aliceAuth, { name: 'KingdomGuards' });
  const msg = await chat.sendChatMessage(adminDb, aliceAuth, { channel: 'clan', text: 'أهلاً بالفريق' }, { skipRateLimit: true });
  const help = await clans.requestClanHelp(adminDb, aliceAuth);

  const bobDb = testEnv.authenticatedContext('bob_uid', { email_verified: true }).firestore();
  const charlieDb = testEnv.authenticatedContext('charlie_uid', { email_verified: true }).firestore();

  // Outsiders Bob & Charlie cannot read clan chat or help_requests
  await assertFails(fsClient.getDoc(fsClient.doc(bobDb, `clans/${clan.clanId}/messages/${msg.messageId}`)));
  await assertFails(fsClient.getDoc(fsClient.doc(bobDb, `clans/${clan.clanId}/help_requests/${help.helpId}`)));

  // After Bob joins clan, Bob CAN read clan messages and help requests, while Charlie still CANNOT
  await clans.joinClan(adminDb, bobAuth, { clanId: clan.clanId });
  await assertSucceeds(fsClient.getDoc(fsClient.doc(bobDb, `clans/${clan.clanId}/messages/${msg.messageId}`)));
  await assertSucceeds(fsClient.getDoc(fsClient.doc(bobDb, `clans/${clan.clanId}/help_requests/${help.helpId}`)));
  await assertFails(fsClient.getDoc(fsClient.doc(charlieDb, `clans/${clan.clanId}/messages/${msg.messageId}`)));

  // Client cannot directly add friend docs, spoof friend requests, or inject clan members
  await assertFails(fsClient.setDoc(fsClient.doc(bobDb, 'users/alice_uid/friends/bob_uid'), { friendUid: 'bob_uid' }));
  await assertFails(fsClient.setDoc(fsClient.doc(bobDb, `clans/${clan.clanId}/members/charlie_uid`), { uid: 'charlie_uid', role: 'leader' }));

  // Server friend request -> accept -> Alice can list own friends; Bob cannot read Alice's friends or blocks list
  const fr = await social.sendFriendRequest(adminDb, aliceAuth, { targetUid: 'bob_uid' });
  await social.respondFriendRequest(adminDb, bobAuth, { requestId: fr.requestId, action: 'accept' });
  const aliceDb = testEnv.authenticatedContext('alice_uid', { email_verified: true }).firestore();
  await assertSucceeds(fsClient.getDoc(fsClient.doc(aliceDb, 'users/alice_uid/friends/bob_uid')));
  await assertFails(fsClient.getDoc(fsClient.doc(bobDb, 'users/alice_uid/friends/bob_uid')));
  await assertFails(fsClient.getDoc(fsClient.doc(bobDb, 'users/alice_uid/blocks/charlie_uid')));
});
