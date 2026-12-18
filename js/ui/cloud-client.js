import { CLOUD } from '../config/cloud.js';

let session = null;
let generation = 0;
export const cloudUser = () => session ? { uid: session.uid, email: session.email } : null;
export const cloudReady = () => CLOUD.enabled && Boolean(CLOUD.firebaseApiKey && CLOUD.firebaseProjectId && /^https:\/\//.test(CLOUD.workerUrl));
export function cloudSignOut() { generation++; session = null; }
async function jsonRequest(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(15000), cache: 'no-store' });
  let body; try { body = await response.json(); } catch { throw new Error('NETWORK_ERROR'); }
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : body.error?.message || 'NETWORK_ERROR');
  return body;
}
async function firebase(action, payload) {
  if (!cloudReady()) throw new Error('NOT_CONFIGURED');
  return jsonRequest(`https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${encodeURIComponent(CLOUD.firebaseApiKey)}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
  });
}
export async function cloudSignIn(email, password, create = false) {
  const ticket = ++generation;
  const result = await firebase(create ? 'signUp' : 'signInWithPassword', { email: email.trim(), password, returnSecureToken: true });
  if (ticket !== generation) throw new Error('SESSION_CHANGED');
  session = { uid: result.localId, email: result.email, token: result.idToken, refresh: result.refreshToken, expires: Date.now() + Number(result.expiresIn) * 1000 };
  // الرموز في الذاكرة فقط، ولا تُحفظ كلمات المرور أو refresh token على الجهاز.
  if (create) {
    try { await cloudVerifyEmail(); } catch { /* يستطيع المستخدم إعادة الإرسال */ }
  }
  return cloudUser();
}
async function idToken() {
  if (!session) throw new Error('UNAUTHENTICATED');
  const current = session;
  if (current.expires > Date.now() + 60000) return current.token;
  const result = await jsonRequest(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(CLOUD.firebaseApiKey)}`, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: current.refresh }),
  });
  if (session !== current) throw new Error('SESSION_CHANGED');
  session = { ...current, token: result.id_token, refresh: result.refresh_token, expires: Date.now() + Number(result.expires_in) * 1000 };
  return session.token;
}
export async function cloudVerifyEmail() {
  return firebase('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: await idToken() });
}
export async function cloudResetPassword(email) {
  return firebase('sendOobCode', { requestType: 'PASSWORD_RESET', email: email.trim() });
}
export async function cloudRefreshIdentity() {
  if (!session) throw new Error('UNAUTHENTICATED');
  session.expires = 0;
  const token = await idToken();
  const result = await firebase('lookup', { idToken: token });
  if (!result.users?.[0]?.emailVerified) throw new Error('EMAIL_NOT_VERIFIED');
}
export async function cloudSaveRequest(method = 'GET', payload) {
  if (!cloudReady()) throw new Error('NOT_CONFIGURED');
  const ticket = generation;
  const token = await idToken();
  const result = await jsonRequest(`${CLOUD.workerUrl.replace(/\/$/, '')}/v1/save`, {
    method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
  if (ticket !== generation) throw new Error('SESSION_CHANGED');
  return result;
}
