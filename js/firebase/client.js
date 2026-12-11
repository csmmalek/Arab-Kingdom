// Isolated Firebase Web Modular SDK (v11.4.0 CDN ESM) client initialization & auth state gate.
import { handleFirestoreError, OperationType } from './errors.js';

const SDK_VER = '11.4.0';
const BASE = `https://www.gstatic.com/firebasejs/${SDK_VER}`;

let sdkPromise = null;
let servicesPromise = null;
let initPromise = null;
let authUnsub = null;
let authEpoch = 0;

let runtimeOverrides = null;

const state = {
  ready: false,
  configured: false,
  appCheckReady: false,
  config: null,
  app: null,
  auth: null,
  db: null,
  functions: null,
  user: null,
  activeUid: null,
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

export function __setClientRuntimeForTest(overrides = null) {
  runtimeOverrides = overrides;
}

export function __resetClientForTest() {
  if (state.profileUnsub) {
    try { state.profileUnsub(); } catch { /* ignore */ }
  }
  if (authUnsub) {
    try { authUnsub(); } catch { /* ignore */ }
  }
  sdkPromise = null;
  servicesPromise = null;
  initPromise = null;
  authUnsub = null;
  authEpoch += 1;
  state.ready = false;
  state.configured = false;
  state.appCheckReady = false;
  state.config = null;
  state.app = null;
  state.auth = null;
  state.db = null;
  state.functions = null;
  state.user = null;
  state.activeUid = null;
  state.profile = null;
  state.isAdmin = false;
  state.connectionError = null;
  state.profileUnsub = null;
}

export async function loadFirebaseSdk() {
  if (runtimeOverrides?.loadSdk) {
    return runtimeOverrides.loadSdk();
  }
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

export function validateAppletFirebaseConfig(cfg) {
  return Boolean(
    cfg
    && typeof cfg === 'object'
    && typeof cfg.apiKey === 'string' && cfg.apiKey.length > 0
    && typeof cfg.projectId === 'string' && cfg.projectId.length > 0
    && typeof cfg.firestoreDatabaseId === 'string' && cfg.firestoreDatabaseId.length > 0,
  );
}

export async function loadAppletFirebaseConfig() {
  if (runtimeOverrides?.loadConfig) {
    const cfg = await runtimeOverrides.loadConfig();
    return validateAppletFirebaseConfig(cfg) ? cfg : null;
  }
  const candidates = ['/firebase-applet-config.json', './firebase-applet-config.json'];
  for (const url of candidates) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (res.ok) {
        const cfg = await res.json();
        if (validateAppletFirebaseConfig(cfg)) {
          return cfg;
        }
      }
    } catch {
      // ignore and try next candidate
    }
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

async function initOptionalAppCheck(app, cfg) {
  const siteKey = String(cfg?.recaptchaSiteKey || '').trim();
  if (!siteKey || runtimeOverrides?.skipAppCheck) {
    state.appCheckReady = false;
    return;
  }
  try {
    const appCheckMod = runtimeOverrides?.loadAppCheck
      ? await runtimeOverrides.loadAppCheck()
      : await import(`${BASE}/firebase-app-check.js`);
    appCheckMod.initializeAppCheck(app, {
      provider: new appCheckMod.ReCaptchaV3Provider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
    state.appCheckReady = true;
  } catch (err) {
    state.appCheckReady = false;
    console.warn('App Check initialization skipped:', err?.message || err);
  }
}

export function getFirebaseState() {
  return {
    ready: state.ready,
    configured: state.configured,
    appCheckReady: state.appCheckReady,
    config: state.config ? { ...state.config } : null,
    user: state.user,
    profile: state.profile,
    isAdmin: state.isAdmin,
    connectionError: state.connectionError,
  };
}

/**
 * Initialize Firebase app/services ONCE without waiting for auth state resolution.
 * Prevents circular deadlocks when auth listeners invoke Firestore or Cloud Functions.
 */
export async function ensureServices() {
  if (servicesPromise) return servicesPromise;
  servicesPromise = (async () => {
    const cfg = await loadAppletFirebaseConfig();
    if (!cfg) {
      state.configured = false;
      return null;
    }

    state.config = cfg;
    const sdk = await loadFirebaseSdk();
    const { appMod, authMod, fsMod, fnMod } = sdk;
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

    await initOptionalAppCheck(app, cfg);

    if (typeof window !== 'undefined' && !runtimeOverrides?.skipConnectionCheck) {
      testConnection(db, fsMod);
    }

    return { ...sdk, app, auth, db, functions };
  })();
  return servicesPromise;
}

export async function getServices() {
  const svc = await ensureServices();
  if (!svc || !state.configured) {
    throw new Error('Firebase is not configured.');
  }
  return svc;
}

export async function callFunction(name, payload = {}) {
  const { fnMod, functions } = await getServices();
  const fn = fnMod.httpsCallable(functions, name);
  const res = await fn(payload);
  return res.data;
}

function clearProfileListener() {
  if (state.profileUnsub) {
    try { state.profileUnsub(); } catch { /* ignore */ }
    state.profileUnsub = null;
  }
}

async function syncSignedInUser(user, epoch) {
  clearProfileListener();

  if (!user) {
    state.profile = null;
    state.isAdmin = false;
    emit('firebase:profile', { profile: null, user: null });
    emit('firebase:auth', { user: null });
    return;
  }

  const { fsMod, db, auth } = await getServices();
  if (epoch !== authEpoch) return;

  // Check admin only if email is verified
  let nextAdmin = false;
  if (user.emailVerified) {
    try {
      const adminSnap = await fsMod.getDoc(fsMod.doc(db, 'admins', user.uid));
      nextAdmin = adminSnap.exists();
    } catch {
      nextAdmin = false;
    }
  }
  if (epoch !== authEpoch) return;
  state.isAdmin = nextAdmin;

  // Initialize or fetch server-authoritative profile
  try {
    const res = await callFunction('initPlayerProfile', {
      name: user.displayName || undefined,
    });
    if (epoch !== authEpoch) return;
    if (res?.profile) {
      state.profile = res.profile;
      emit('firebase:profile', { profile: state.profile, user });
    }
  } catch (err) {
    if (epoch !== authEpoch) return;
    // Fallback read if Functions are not yet deployed; never fabricate balances
    try {
      const snap = await fsMod.getDoc(fsMod.doc(db, 'users', user.uid));
      if (epoch !== authEpoch) return;
      state.profile = snap.exists() ? snap.data() : null;
      emit('firebase:profile', { profile: state.profile, user });
    } catch (readErr) {
      if (epoch !== authEpoch) return;
      handleFirestoreError(readErr, OperationType.GET, `users/${user.uid}`, auth);
    }
    console.warn('initPlayerProfile callable unavailable:', err?.message || err);
  }

  if (epoch !== authEpoch) return;

  // Subscribe to real-time updates on own profile
  state.profileUnsub = fsMod.onSnapshot(
    fsMod.doc(db, 'users', user.uid),
    (snap) => {
      if (epoch !== authEpoch) return;
      if (snap.exists()) {
        state.profile = snap.data();
        emit('firebase:profile', { profile: state.profile, user });
      }
    },
    (error) => {
      if (epoch !== authEpoch) return;
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`, auth);
    },
  );

  if (epoch === authEpoch) {
    emit('firebase:auth', { user });
  }
}

export async function initFirebase() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const svc = await ensureServices();
    if (!svc || !state.configured) {
      state.ready = true;
      state.configured = false;
      emit('firebase:ready');
      return getFirebaseState();
    }

    const { authMod, auth } = svc;

    await new Promise((resolve) => {
      let first = true;
      authUnsub = authMod.onAuthStateChanged(auth, async (user) => {
        const epoch = ++authEpoch;
        const prevUid = state.activeUid;
        const nextUid = user?.uid || null;
        const switchedAccount = Boolean(prevUid && nextUid && prevUid !== nextUid);

        clearProfileListener();
        state.user = user || null;
        state.activeUid = nextUid;

        if (!nextUid || switchedAccount) {
          state.profile = null;
          state.isAdmin = false;
          emit('firebase:profile', { profile: null, user: state.user, switchedAccount });
          emit('firebase:auth', { user: state.user, switchedAccount });
        }

        try {
          await syncSignedInUser(user, epoch);
        } catch (e) {
          console.error('Auth sync error:', e);
        } finally {
          if (first) {
            first = false;
            state.ready = true;
            emit('firebase:ready');
            resolve();
          }
        }
      });
    });

    return getFirebaseState();
  })();
  return initPromise;
}
