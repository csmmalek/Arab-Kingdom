// Isolated Firebase Web Modular SDK (v11.4.0 CDN ESM) client initialization & auth state gate.
import { handleFirestoreError, OperationType } from './errors.js';

const SDK_VER = '11.4.0';
const BASE = `https://www.gstatic.com/firebasejs/${SDK_VER}`;

let sdkPromise = null;
let initPromise = null;

const state = {
  ready: false,
  configured: false,
  config: null,
  app: null,
  auth: null,
  db: null,
  functions: null,
  user: null,
  profile: null,
  isAdmin: false,
  connectionError: null,
  profileUnsub: null,
};

function emit(name, detail = {}) {
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent(name, { detail: { ...getFirebaseState(), ...detail } }));
  }
}

export async function loadFirebaseSdk() {
  if (!sdkPromise) {
    sdkPromise = Promise.all([
      import(`${BASE}/firebase-app.js`),
      import(`${BASE}/firebase-auth.js`),
      import(`${BASE}/firebase-firestore.js`),
      import(`${BASE}/firebase-functions.js`),
    ]).then(([appMod, authMod, fsMod, fnMod]) => ({
      appMod,
      authMod,
      fsMod,
      fnMod,
    }));
  }
  return sdkPromise;
}

export async function loadAppletFirebaseConfig() {
  try {
    const res = await fetch('/firebase-applet-config.json', { cache: 'no-cache' });
    if (res.ok) {
      const cfg = await res.json();
      if (cfg?.apiKey && cfg?.projectId && cfg?.firestoreDatabaseId) {
        return cfg;
      }
    }
  } catch {
    // ignore and check fallback config
  }
  return null;
}

async function testConnection(db, fsMod) {
  try {
    await fsMod.getDocFromServer(fsMod.doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      state.connectionError = 'Please check your Firebase configuration.';
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function getFirebaseState() {
  return {
    ready: state.ready,
    configured: state.configured,
    config: state.config ? { ...state.config } : null,
    user: state.user,
    profile: state.profile,
    isAdmin: state.isAdmin,
    connectionError: state.connectionError,
  };
}

export async function getServices() {
  await initFirebase();
  if (!state.configured) {
    throw new Error('Firebase is not configured.');
  }
  const sdk = await loadFirebaseSdk();
  return {
    ...sdk,
    app: state.app,
    auth: state.auth,
    db: state.db,
    functions: state.functions,
  };
}

export async function callFunction(name, payload = {}) {
  const { fnMod, functions } = await getServices();
  const fn = fnMod.httpsCallable(functions, name);
  const res = await fn(payload);
  return res.data;
}

async function syncSignedInUser(user) {
  if (state.profileUnsub) {
    state.profileUnsub();
    state.profileUnsub = null;
  }
  if (!user) {
    state.profile = null;
    state.isAdmin = false;
    emit('firebase:auth');
    return;
  }

  const { fsMod } = await getServices();

  // Check admin only if email is verified
  if (user.emailVerified) {
    try {
      const adminSnap = await fsMod.getDoc(fsMod.doc(state.db, 'admins', user.uid));
      state.isAdmin = adminSnap.exists();
    } catch {
      state.isAdmin = false;
    }
  } else {
    state.isAdmin = false;
  }

  // Initialize or fetch server-authoritative profile
  try {
    const res = await callFunction('initPlayerProfile', {
      name: user.displayName || undefined,
    });
    if (res?.profile) {
      state.profile = res.profile;
      emit('firebase:profile', { profile: state.profile });
    }
  } catch (err) {
    // Fallback read if Functions are not yet deployed; never fabricate balances
    try {
      const snap = await fsMod.getDoc(fsMod.doc(state.db, 'users', user.uid));
      state.profile = snap.exists() ? snap.data() : null;
    } catch (readErr) {
      handleFirestoreError(readErr, OperationType.GET, `users/${user.uid}`, state.auth);
    }
    console.warn('initPlayerProfile callable unavailable:', err?.message || err);
  }

  // Subscribe to real-time updates on own profile
  state.profileUnsub = fsMod.onSnapshot(
    fsMod.doc(state.db, 'users', user.uid),
    (snap) => {
      if (snap.exists()) {
        state.profile = snap.data();
        emit('firebase:profile', { profile: state.profile });
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`, state.auth);
    },
  );

  emit('firebase:auth');
}

export async function initFirebase() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const cfg = await loadAppletFirebaseConfig();
    if (!cfg) {
      state.ready = true;
      state.configured = false;
      emit('firebase:ready');
      return getFirebaseState();
    }

    state.config = cfg;
    const { appMod, authMod, fsMod, fnMod } = await loadFirebaseSdk();
    const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(cfg);
    // CRITICAL: Always pass firestoreDatabaseId explicitly
    const db = fsMod.getFirestore(app, cfg.firestoreDatabaseId);
    const auth = authMod.getAuth(app);
    const functions = fnMod.getFunctions(app, 'europe-west2');

    state.app = app;
    state.db = db;
    state.auth = auth;
    state.functions = functions;
    state.configured = true;

    if (typeof window !== 'undefined') {
      testConnection(db, fsMod);
    }

    await new Promise((resolve) => {
      let first = true;
      authMod.onAuthStateChanged(auth, async (user) => {
        state.user = user;
        await syncSignedInUser(user).catch((e) => console.error('Auth sync error:', e));
        if (first) {
          first = false;
          state.ready = true;
          emit('firebase:ready');
          resolve();
        }
      });
    });

    return getFirebaseState();
  })();
  return initPromise;
}
