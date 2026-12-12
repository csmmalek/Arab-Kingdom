import {createGoogleBridge} from '../native/google.js';
// Firebase Authentication: Email/Password, Google Popup, Password Reset, Guest (Anonymous) & Account Linking
import { getServices, getFirebaseState } from './client.js';
import { sanitizeName } from './validators.js';

export async function signInWithEmail(email, password) {
  const { authMod, auth } = await getServices();
  return authMod.signInWithEmailAndPassword(auth, String(email).trim(), String(password));
}

export async function signUpWithEmail(email, password, name = '') {
  const { authMod, auth } = await getServices();
  const cred = await authMod.createUserWithEmailAndPassword(auth, String(email).trim(), String(password));
  const cleanName = sanitizeName(name, '');
  if (cleanName) {
    await authMod.updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
  }
  await authMod.sendEmailVerification(cred.user).catch(() => {});
  return cred;
}

export function isCapacitorNative() {
  try {
    if (globalThis.Capacitor?.isNativePlatform?.()) return true;
    return globalThis.location?.protocol === 'capacitor:';
  } catch {
    return false;
  }
}

const nativeGoogleToken=createGoogleBridge({getConfig:()=>getFirebaseState().config});
async function getCapacitorGoogleCredential(authMod, options) {
  const nativeAuth = globalThis.Capacitor?.Plugins?.FirebaseAuthentication;
  if (typeof nativeAuth?.signInWithGoogle === 'function') {
    const res = await nativeAuth.signInWithGoogle();
    const idToken = res?.credential?.idToken || res?.idToken;
    if (idToken) {
      return authMod.GoogleAuthProvider.credential(idToken);
    }
  }
  if(globalThis.Capacitor?.isPluginAvailable?.('SocialLogin')){
    const token=await nativeGoogleToken(options);
    return authMod.GoogleAuthProvider.credential(token);
  }
  const err = new Error('Native Google Sign-In plugin is required on Android Capacitor.');
  err.code = 'auth/capacitor-google-native-plugin-required';
  throw err;
}

export async function signInWithGoogle(options) {
  const { authMod, auth } = await getServices();
  if (isCapacitorNative()) {
    const credential = await getCapacitorGoogleCredential(authMod, options);
    return authMod.signInWithCredential(auth, credential);
  }
  const provider = new authMod.GoogleAuthProvider();
  return authMod.signInWithPopup(auth, provider);
}

export async function signInAsGuest() {
  const { authMod, auth } = await getServices();
  return authMod.signInAnonymously(auth);
}

export async function linkGuestWithEmail(email, password, name = '') {
  const { authMod, auth } = await getServices();
  const current = auth.currentUser;
  if (!current || !current.isAnonymous) {
    throw new Error('Only guest accounts can be linked.');
  }
  const credential = authMod.EmailAuthProvider.credential(String(email).trim(), String(password));
  const res = await authMod.linkWithCredential(current, credential);
  const cleanName = sanitizeName(name, '');
  if (cleanName) {
    await authMod.updateProfile(res.user, { displayName: cleanName }).catch(() => {});
  }
  await authMod.sendEmailVerification(res.user).catch(() => {});
  return res;
}

export async function linkGuestWithGoogle() {
  const { authMod } = await getServices();
  const current = (await getServices()).auth.currentUser;
  if (!current || !current.isAnonymous) {
    throw new Error('Only guest accounts can be linked.');
  }
  if (isCapacitorNative()) {
    const credential = await getCapacitorGoogleCredential(authMod);
    return authMod.linkWithCredential(current, credential);
  }
  const provider = new authMod.GoogleAuthProvider();
  return authMod.linkWithPopup(current, provider);
}

export async function sendPasswordReset(email) {
  const { authMod, auth } = await getServices();
  return authMod.sendPasswordResetEmail(auth, String(email).trim());
}

export async function resendVerificationEmail() {
  const { authMod, auth } = await getServices();
  if (!auth.currentUser) throw new Error('Not signed in.');
  return authMod.sendEmailVerification(auth.currentUser);
}

export async function logoutFirebase() {
  const { authMod, auth } = await getServices();
  return authMod.signOut(auth);
}

export function authSummary() {
  const st = getFirebaseState();
  return {
    configured: st.configured,
    ready: st.ready,
    signedIn: !!st.user,
    isAnonymous: !!st.user?.isAnonymous,
    emailVerified: !!st.user?.emailVerified,
    isAdmin: st.isAdmin,
    user: st.user,
    profile: st.profile,
  };
}
