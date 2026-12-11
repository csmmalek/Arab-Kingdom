import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  initFirebase,
  getServices,
  getFirebaseState,
  __setClientRuntimeForTest,
  __resetClientForTest,
} from '../js/firebase/client.js';
import { signInWithGoogle, isCapacitorNative } from '../js/firebase/auth.js';

function createMockSdkHarness() {
  let authListener = null;
  let adminDocs = new Set(['admin_uid']);
  let profileResults = new Map();
  let unsubCount = 0;
  const activeListeners = new Set();
  const delayedProfileResolvers = new Map();

  const sdk = {
    appMod: {
      getApps: () => [],
      getApp: () => ({ name: '[DEFAULT]' }),
      initializeApp: (cfg) => ({ name: '[DEFAULT]', options: cfg }),
    },
    authMod: {
      getAuth: () => ({ currentUser: null }),
      GoogleAuthProvider: class { static credential(t) { return { token: t }; } },
      signInWithPopup: async () => ({ popup: true }),
      signInWithCredential: async (_auth, cred) => ({ cred }),
      onAuthStateChanged(auth, cb) {
        authListener = async (user) => {
          auth.currentUser = user;
          await cb(user);
        };
        return () => {
          authListener = null;
        };
      },
    },
    fsMod: {
      getFirestore: (_app, databaseId) => ({ databaseId }),
      doc: (_db, ...segs) => segs.join('/'),
      async getDoc(path) {
        if (path.startsWith('admins/')) {
          const uid = path.split('/')[1];
          return { exists: () => adminDocs.has(uid), data: () => ({ role: 'admin' }) };
        }
        return { exists: () => false, data: () => undefined };
      },
      onSnapshot(path, onNext) {
        activeListeners.add(path);
        const snapData = profileResults.get(path);
        if (snapData) {
          onNext({ exists: () => true, data: () => snapData });
        }
        return () => {
          unsubCount += 1;
          activeListeners.delete(path);
        };
      },
    },
    fnMod: {
      getFunctions: (_app, region) => ({ region }),
      httpsCallable: (_fn, name) => async (payload) => {
        if (name !== 'initPlayerProfile') return { data: { ok: true, payload } };
        const uid = sdk._currentUid;
        if (delayedProfileResolvers.has(uid)) {
          return { data: await delayedProfileResolvers.get(uid)() };
        }
        return { data: { profile: profileResults.get(`users/${uid}`) || { uid, name: 'Player', coins: 2000, gems: 50 } } };
      },
    },
    _currentUid: null,
    emitAuth: async (user) => {
      sdk._currentUid = user?.uid || null;
      await authListener(user);
    },
    setProfile: (uid, data) => profileResults.set(`users/${uid}`, data),
    setDelayedProfile: (uid, promiseFactory) => delayedProfileResolvers.set(uid, promiseFactory),
    getActiveListeners: () => [...activeListeners],
    getUnsubCount: () => unsubCount,
  };

  return sdk;
}

const VALID_CFG = {
  apiKey: 'AIzaTestKeyForUnitTestsOnly123456',
  projectId: 'cybernetic-arc-w4cnq',
  firestoreDatabaseId: 'ai-studio-arabkingdom-7d0a2828-94bd-4185-af4d-40e8ae255b2a',
};

beforeEach(() => {
  __resetClientForTest();
});

afterEach(() => {
  __setClientRuntimeForTest(null);
  __resetClientForTest();
  delete globalThis.Capacitor;
});

test('initFirebase لا يعلق عند بدء التشغيل بحساب محفوظ (كسر حلقة الانتظار)', async () => {
  const sdk = createMockSdkHarness();
  sdk.setProfile('persisted_1', { uid: 'persisted_1', name: 'SavedKing', coins: 3500, gems: 90, level: 7 });

  __setClientRuntimeForTest({
    loadConfig: async () => VALID_CFG,
    loadSdk: async () => sdk,
    skipAppCheck: true,
    skipConnectionCheck: true,
  });

  const initDone = initFirebase();
  // Wait microtasks for onAuthStateChanged registration, then fire persisted user immediately
  await new Promise((r) => setTimeout(r, 10));
  const triggerAndInit = Promise.all([
    sdk.emitAuth({ uid: 'persisted_1', displayName: 'SavedKing', emailVerified: false }),
    initDone,
  ]);

  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('DEADLOCK: initFirebase timed out')), 1000));
  const [, finalState] = await Promise.race([triggerAndInit, timeout]);

  assert.equal(finalState.ready, true);
  assert.equal(finalState.configured, true);
  assert.equal(finalState.user.uid, 'persisted_1');
  assert.equal(finalState.profile.name, 'SavedKing');
  assert.deepEqual(sdk.getActiveListeners(), ['users/persisted_1']);

  const services = await getServices();
  assert.equal(services.db.databaseId, VALID_CFG.firestoreDatabaseId);
});

test('الخروج وتبديل الحساب يلغيان الاشتراكات ويمنعان بقاء بيانات الحساب السابق', async () => {
  const sdk = createMockSdkHarness();
  sdk.setProfile('admin_uid', { uid: 'admin_uid', name: 'AdminOne', coins: 9999, gems: 500 });
  sdk.setProfile('user_two', { uid: 'user_two', name: 'SecondPlayer', coins: 2000, gems: 50 });

  // Simulate slow network response for first user when switching rapidly to second user
  let releaseSlowAdmin = null;
  sdk.setDelayedProfile('admin_uid', () => new Promise((resolve) => {
    releaseSlowAdmin = () => resolve({ profile: { uid: 'admin_uid', name: 'AdminOne', coins: 9999, gems: 500 } });
  }));

  __setClientRuntimeForTest({
    loadConfig: async () => VALID_CFG,
    loadSdk: async () => sdk,
    skipAppCheck: true,
    skipConnectionCheck: true,
  });

  const initP = initFirebase();
  await new Promise((r) => setTimeout(r, 10));

  // First auth fires (admin_uid), hangs on initPlayerProfile
  const firstEmit = sdk.emitAuth({ uid: 'admin_uid', emailVerified: true });
  await new Promise((r) => setTimeout(r, 10));

  // User switches to user_two before admin_uid resolves
  await sdk.emitAuth({ uid: 'user_two', emailVerified: false });
  // Release delayed admin_uid response afterwards — must be discarded by epoch!
  releaseSlowAdmin?.();
  await firstEmit;
  await initP;

  let st = getFirebaseState();
  assert.equal(st.user.uid, 'user_two');
  assert.equal(st.profile.uid, 'user_two');
  assert.equal(st.profile.name, 'SecondPlayer');
  assert.equal(st.isAdmin, false);
  assert.deepEqual(sdk.getActiveListeners(), ['users/user_two']);

  // Now sign out -> listener must unsubscribe & profile must clear
  await sdk.emitAuth(null);
  st = getFirebaseState();
  assert.equal(st.user, null);
  assert.equal(st.profile, null);
  assert.equal(st.isAdmin, false);
  assert.deepEqual(sdk.getActiveListeners(), []);
  assert.ok(sdk.getUnsubCount() >= 1);
});

test('تمييز تسجيل Google بين المتصفح وبيئة Capacitor Android', async () => {
  const sdk = createMockSdkHarness();
  __setClientRuntimeForTest({
    loadConfig: async () => VALID_CFG,
    loadSdk: async () => sdk,
    skipAppCheck: true,
    skipConnectionCheck: true,
  });

  // Web environment -> uses signInWithPopup
  assert.equal(isCapacitorNative(), false);
  const webRes = await signInWithGoogle();
  assert.equal(webRes.popup, true);

  // Native Capacitor without plugin -> explicit error (does not pretend popup works)
  globalThis.Capacitor = { isNativePlatform: () => true, Plugins: {} };
  assert.equal(isCapacitorNative(), true);
  await assert.rejects(signInWithGoogle(), /capacitor-google-native-plugin-required|Native Google Sign-In/);

  // Native Capacitor with plugin -> uses native idToken credential
  globalThis.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      FirebaseAuthentication: {
        signInWithGoogle: async () => ({ credential: { idToken: 'native-id-token' } }),
      },
    },
  };
  const nativeRes = await signInWithGoogle();
  assert.deepEqual(nativeRes.cred, { token: 'native-id-token' });
});
