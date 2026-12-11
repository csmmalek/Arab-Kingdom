// طبقة الاتصال الحقيقية: Firebase Auth + Firestore REST (تعمل في المتصفح وفي APK)
// لا يوجد أي محاكاة هنا: إن لم تُضبط بيانات المشروع تبقى الدوال معطّلة وتُعيد MISSING_CONFIG.
import { collectionUrl, queryBody, parseDoc, patchWrite, updateWrite, appendTransform, incrementTransform, removeTransform } from './firestore.js';

const CONFIG_KEY = 'arab-kingdom-backend';
const AUTH_KEY = 'arab-kingdom-auth';
const IDENTITY = 'https://identitytoolkit.googleapis.com/v1/accounts:';
const TOKEN_URL = 'https://securetoken.googleapis.com/v1/token';

const emptyConfig = { enabled: false, apiKey: '', projectId: '', authDomain: '', googleClientId: '', workerUrl: '' };
let cfg = { ...emptyConfig };
let session = null;
let loading = null;

const readJson = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* تجاهل */ } };
const emit = (name) => document.dispatchEvent(new CustomEvent(name, { detail: { user: session?.user || null, ready: configured() } }));

/* ---------- الإعداد ---------- */

export const config = () => ({ ...cfg });
export const configured = () => !!(cfg.apiKey && cfg.projectId);
export const signedIn = () => !!session?.user;
export const user = () => session?.user || null;
export const authToken = () => session?.idToken || '';

export function validateConfig(input = {}) {
  const out = {};
  if (input.apiKey && !/^AIza[0-9A-Za-z_-]{20,}$/.test(String(input.apiKey).trim())) out.apiKey = 'apiKey غير صالح';
  if (input.projectId && !/^[a-z0-9][a-z0-9-]{3,29}$/.test(String(input.projectId).trim())) out.projectId = 'projectId غير صالح';
  if (input.workerUrl && !/^https:\/\/[\w.-]+(:\d+)?(\/.*)?$/.test(String(input.workerUrl).trim())) out.workerUrl = 'workerUrl يجب أن يبدأ بـ https://';
  return { ok: !Object.keys(out).length, errors: out };
}

export async function loadBackendConfig() {
  if (loading) return loading;
  loading = (async () => {
    let file = {};
    try {
      const res = await fetch('assets/config/backend.json', { cache: 'no-cache' });
      if (res.ok) file = await res.json();
    } catch { /* بلا ملف: نستخدم المحلي */ }
    cfg = { ...emptyConfig, ...file, ...(readJson(CONFIG_KEY, {}) || {}) };
    session = readJson(AUTH_KEY, null);
    if (session?.expiresAt && session.expiresAt < Date.now() + 60000) {
      try { await refresh(); } catch { session = null; writeJson(AUTH_KEY, null); }
    }
    emit('backend:ready');
    return config();
  })();
  return loading;
}

export function saveConfig(partial) {
  const clean = Object.fromEntries(Object.entries(partial || {}).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
  cfg = { ...cfg, ...clean };
  writeJson(CONFIG_KEY, cfg);
  emit('backend:ready');
  return config();
}

/* ---------- الأخطاء ---------- */

const ERRORS = {
  EMAIL_EXISTS: 'هذا البريد مسجّل مسبقاً',
  EMAIL_NOT_FOUND: 'لا يوجد حساب بهذا البريد',
  INVALID_PASSWORD: 'كلمة المرور غير صحيحة',
  INVALID_LOGIN_CREDENTIALS: 'البريد أو كلمة المرور غير صحيحة',
  WEAK_PASSWORD: 'كلمة المرور ضعيفة (6 أحرف على الأقل)',
  MISSING_PASSWORD: 'أدخل كلمة المرور',
  INVALID_EMAIL: 'بريد إلكتروني غير صالح',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'محاولات كثيرة، حاول لاحقاً',
  OPERATION_NOT_ALLOWED: 'تسجيل الدخول بالبريد غير مفعّل في Firebase',
  API_KEY_INVALID: 'مفتاح Firebase غير صحيح',
  PERMISSION_DENIED: 'صلاحيات Firestore تمنع هذه العملية',
  MISSING_CONFIG: 'لم تُضبط بيانات Firebase بعد',
  OFFLINE: 'لا يوجد اتصال بالإنترنت',
};
export class BackendError extends Error {
  constructor(code, extra = '') { super(ERRORS[code] || `${code}${extra ? `: ${extra}` : ''}`); this.code = code; }
}

async function http(url, { method = 'GET', body, token, headers = {} } = {}) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new BackendError('OFFLINE');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = data?.error?.message || `HTTP_${res.status}`;
    throw new BackendError(code.split(' : ')[0], code);
  }
  return data;
}

const needConfig = () => { if (!configured()) throw new BackendError('MISSING_CONFIG'); };

/* ---------- الهوية ---------- */

function storeSession(payload) {
  session = {
    idToken: payload.idToken,
    refreshToken: payload.refreshToken,
    expiresAt: Date.now() + Number(payload.expiresIn || 3600) * 1000,
    user: { uid: payload.localId, email: payload.email || '', name: payload.displayName || '' },
  };
  writeJson(AUTH_KEY, session);
  emit('backend:auth');
  return session.user;
}

export async function signUp(email, password, name = '') {
  needConfig();
  const data = await http(`${IDENTITY}signUp?key=${encodeURIComponent(cfg.apiKey)}`, { method: 'POST', body: { email, password, returnSecureToken: true } });
  const u = storeSession(data);
  if (name) {
    try {
      await http(`${IDENTITY}update?key=${encodeURIComponent(cfg.apiKey)}`, { method: 'POST', body: { idToken: data.idToken, displayName: name, returnSecureToken: false } });
      u.name = name; session.user.name = name; writeJson(AUTH_KEY, session);
    } catch { /* الاسم اختياري */ }
  }
  return u;
}

export async function signIn(email, password) {
  needConfig();
  const data = await http(`${IDENTITY}signInWithPassword?key=${encodeURIComponent(cfg.apiKey)}`, { method: 'POST', body: { email, password, returnSecureToken: true } });
  return storeSession(data);
}

export async function refresh() {
  if (!session?.refreshToken) throw new BackendError('OFFLINE');
  const res = await fetch(`${TOKEN_URL}?key=${encodeURIComponent(cfg.apiKey)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(session.refreshToken)}`,
  });
  if (!res.ok) throw new BackendError('TOKEN_REFRESH');
  const d = await res.json();
  return storeSession({ idToken: d.id_token, refreshToken: d.refresh_token, expiresIn: d.expires_in, localId: session.user.uid, email: session.user.email, displayName: session.user.name });
}

export async function restore() {
  if (!configured()) return null;
  if (session?.idToken) {
    if (session.expiresAt < Date.now() + 60000) { try { await refresh(); } catch { /* نكمل بالرمز المنتهي */ } }
    emit('backend:auth');
    return session.user;
  }
  return null;
}

export function signOut() {
  session = null;
  writeJson(AUTH_KEY, null);
  emit('backend:auth');
}

export async function sendReset(email) {
  needConfig();
  await http(`${IDENTITY}sendOobCode?key=${encodeURIComponent(cfg.apiKey)}`, { method: 'POST', body: { requestType: 'PASSWORD_RESET', email } });
}

/** اختبار سريع للمفتاح: خطأ البريد يعني أن المفتاح يعمل */
export async function testConnection() {
  needConfig();
  try {
    await http(`${IDENTITY}createAuthUri?key=${encodeURIComponent(cfg.apiKey)}`, { method: 'POST', body: { identifier: 'test@example.com', continueUri: 'http://localhost' } });
    return { ok: true };
  } catch (e) {
    if (['EMAIL_NOT_FOUND', 'INVALID_EMAIL'].includes(e.code)) return { ok: true };
    return { ok: false, error: e.message };
  }
}

/* ---------- Firestore ---------- */

async function token() {
  if (!session?.idToken) throw new BackendError('SIGN_IN_REQUIRED');
  if (session.expiresAt < Date.now() + 30000) { try { await refresh(); } catch { /* نحاول بالمنتهي */ } }
  return session.idToken;
}

export async function getDoc(path, { auth = true } = {}) {
  needConfig();
  const url = `${collectionUrl(cfg.projectId, path)}?key=${encodeURIComponent(cfg.apiKey)}`;
  const tokenValue = auth ? await token() : '';
  let res;
  try {
    res = await fetch(url, { headers: tokenValue ? { Authorization: `Bearer ${tokenValue}` } : {} });
  } catch { throw new BackendError('OFFLINE'); }
  if (res.status === 404) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new BackendError((data?.error?.message || `HTTP_${res.status}`).split(' : ')[0], data?.error?.message);
  return parseDoc(data);
}

export async function setDoc(path, fields, { merge = true } = {}) {
  needConfig();
  const t = await token();
  const write = merge ? patchWrite(path, fields) : updateWrite(path, fields);
  const url = `${collectionUrl(cfg.projectId, ':commit')}?key=${encodeURIComponent(cfg.apiKey)}`;
  return http(url, { method: 'POST', token: t, body: { writes: [write] } });
}

export async function commitWrites(writes) {
  needConfig();
  const t = await token();
  const url = `${collectionUrl(cfg.projectId, ':commit')}?key=${encodeURIComponent(cfg.apiKey)}`;
  return http(url, { method: 'POST', token: t, body: { writes } });
}

export async function runQuery(body) {
  needConfig();
  const t = await token();
  const url = `${collectionUrl(cfg.projectId, ':runQuery')}?key=${encodeURIComponent(cfg.apiKey)}`;
  const rows = await http(url, { method: 'POST', token: t, body });
  return (Array.isArray(rows) ? rows : []).filter((r) => r.document).map((r) => parseDoc(r.document));
}

/* ---------- الملف الشخصي والأعضاء ---------- */

export const profileDoc = (uid) => `users/${uid}`;
export const clanDoc = (id) => `clans/${id}`;

export function profileFields(p) {
  return {
    name: p.name, level: p.level, stars: p.stars, coins: p.coins, gems: p.gems ?? 0,
    frame: p.frame || '', clanId: p.clanId || '', updatedAt: Date.now(),
  };
}

export async function loadProfile(uid = session?.user?.uid) {
  if (!uid) throw new BackendError('SIGN_IN_REQUIRED');
  return getDoc(profileDoc(uid));
}

export async function saveProfile(p) {
  if (!signedIn()) return null;
  return setDoc(profileDoc(session.user.uid), profileFields(p));
}

let syncTimer = 0;
export function queueProfileSync(getPlayer) {
  if (!configured() || !signedIn()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => { try { saveProfile(getPlayer()); } catch { /* يُعاد لاحقاً */ } }, 2500);
}

export async function topPlayers(limit = 50) {
  const rows = await runQuery(queryBody({ collection: 'users', orderBy: 'stars', limit }));
  return rows.filter((r) => r.name);
}

export async function listClans(limit = 50) {
  const rows = await runQuery(queryBody({ collection: 'clans', orderBy: 'score', limit }));
  return rows;
}

/** انضمام ذرّي: إضافة العضو للتحالف + زيادة العدد + ربط الحساب */
export async function joinClanRemote(clanId, uid = session?.user?.uid) {
  if (!uid) throw new BackendError('SIGN_IN_REQUIRED');
  await commitWrites([
    appendTransform(clanDoc(clanId), 'members', uid),
    incrementTransform(clanDoc(clanId), 'memberCount', 1),
    patchWrite(profileDoc(uid), { clanId }),
  ]);
  return getDoc(clanDoc(clanId));
}

export async function leaveClanRemote(clanId, uid = session?.user?.uid) {
  if (!uid) throw new BackendError('SIGN_IN_REQUIRED');
  await commitWrites([
    removeTransform(clanDoc(clanId), 'members', uid),
    incrementTransform(clanDoc(clanId), 'memberCount', -1),
    patchWrite(profileDoc(uid), { clanId: '' }),
  ]);
}

export async function isAdmin(uid = session?.user?.uid) {
  if (!uid) return false;
  try { return !!(await getDoc(`admins/${uid}`)); } catch { return false; }
}

/** إرسال نقاط/تقدم عبر Cloudflare Worker (تحقق خادمي + معاملات) */
export async function callWorker(path, payload = {}, { method = 'POST' } = {}) {
  if (!cfg.workerUrl) throw new BackendError('MISSING_WORKER');
  const t = await token();
  let res;
  try {
    res = await fetch(`${cfg.workerUrl.replace(/\/$/, '')}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
      body: method === 'GET' ? undefined : JSON.stringify(payload),
    });
  } catch { throw new BackendError('OFFLINE'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new BackendError(data?.error || `HTTP_${res.status}`, data?.message || '');
  return data;
}
