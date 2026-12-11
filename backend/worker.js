/**
 * Arab-Kingdom API — Cloudflare Worker (حقيقي، بلا محاكاة)
 * يتحقق من Firebase ID Token ثم يكتب في Firestore بمفتاح خدمة (service account).
 *
 * متغيرات البيئة المطلوبة (wrangler secret put ...):
 *   FIREBASE_PROJECT_ID   مثال: arab-kingdom
 *   FIREBASE_API_KEY      مفتاح الويب (يُستخدم لتبادل الرموز فقط)
 *   FIREBASE_SERVICE_ACCOUNT  محتوى ملف مفتاح الخدمة JSON كاملاً
 *   ALLOWED_ORIGIN        أصل الواجهة، مثال: https://csmmalek.github.io  (أو * للتجربة)
 */

export default {
  async fetch(request, env) {
    const cors = corsHeaders(env, request);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    try {
      if (url.pathname === '/health') return json({ ok: true, service: 'arab-kingdom-api' }, cors);
      const auth = await verifyIdToken(request.headers.get('Authorization'), env);
      if (!auth.ok) return json({ error: 'UNAUTHORIZED', message: auth.error }, cors, 401);
      const uid = auth.uid;

      if (url.pathname === '/me' && request.method === 'GET') {
        const admin = await isAdmin(env, uid);
        return json({ uid, admin }, cors);
      }

      if (url.pathname === '/leaderboard' && request.method === 'GET') {
        const type = url.searchParams.get('type') === 'clans' ? 'clans' : 'users';
        const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 50));
        const rows = await fsQuery(env, {
          structuredQuery: {
            from: [{ collectionId: type }],
            orderBy: [{ field: { fieldPath: type === 'clans' ? 'score' : 'stars' }, direction: 'DESCENDING' }],
            limit,
          },
        });
        return json({ type, rows }, cors);
      }

      if (url.pathname === '/score' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const fields = pickNumbers(body, ['stars', 'level', 'coins', 'gems']);
        if (!Object.keys(fields).length) return json({ error: 'BAD_REQUEST' }, cors, 400);
        await fsCommit(env, [patch(`users/${uid}`, { ...fields, updatedAt: Date.now() })]);
        return json({ ok: true, fields }, cors);
      }

      if (url.pathname === '/clan/join' && request.method === 'POST') {
        const { clanId } = await request.json().catch(() => ({}));
        if (!clanId || !/^[A-Za-z0-9_-]{2,64}$/.test(clanId)) return json({ error: 'BAD_CLAN' }, cors, 400);
        await fsCommit(env, [
          transformAppend(`clans/${clanId}`, 'members', uid),
          transformIncrement(`clans/${clanId}`, 'memberCount', 1),
          patch(`users/${uid}`, { clanId }),
        ]);
        const clan = await fsGet(env, `clans/${clanId}`);
        return json({ ok: true, clan }, cors);
      }

      if (url.pathname === '/clan/leave' && request.method === 'POST') {
        const { clanId } = await request.json().catch(() => ({}));
        if (!clanId) return json({ error: 'BAD_CLAN' }, cors, 400);
        await fsCommit(env, [
          transformRemove(`clans/${clanId}`, 'members', uid),
          transformIncrement(`clans/${clanId}`, 'memberCount', -1),
          patch(`users/${uid}`, { clanId: '' }),
        ]);
        return json({ ok: true }, cors);
      }

      if (url.pathname === '/admin/users' && request.method === 'GET') {
        if (!(await isAdmin(env, uid))) return json({ error: 'FORBIDDEN' }, cors, 403);
        const rows = await fsQuery(env, {
          structuredQuery: { from: [{ collectionId: 'users' }], orderBy: [{ field: { fieldPath: 'updatedAt' }, direction: 'DESCENDING' }], limit: 50 },
        });
        return json({ rows }, cors);
      }

      return json({ error: 'NOT_FOUND' }, cors, 404);
    } catch (e) {
      return json({ error: 'SERVER', message: String(e?.message || e) }, cors, 500);
    }
  },
};

/* ---------------- CORS ---------------- */
function corsHeaders(env, request) {
  const allowed = env.ALLOWED_ORIGIN || '*';
  const origin = request.headers.get('Origin') || '';
  const allow = allowed === '*' ? '*' : (origin === allowed ? origin : allowed);
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    Vary: 'Origin',
  };
}
const json = (obj, cors, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...cors } });

/* ---------------- التحقق من هوية Firebase ---------------- */
// نتحقق عبر Identity Toolkit (Google يفحص التوقيع والصلاحية) بدل تحليل شهادات X.509 داخل Worker.
async function verifyIdToken(header, env) {
  if (!header?.startsWith('Bearer ')) return { ok: false, error: 'MISSING_TOKEN' };
  const token = header.slice(7);
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: token }),
  });
  const data = await res.json().catch(() => ({}));
  const user = data?.users?.[0];
  if (!res.ok || !user?.localId) return { ok: false, error: data?.error?.message || 'INVALID_TOKEN' };
  return { ok: true, uid: user.localId, email: user.email };
}

function pemToDer(pem) {
  const body = pem.replace(/-----BEGIN CERTIFICATE-----|-----END CERTIFICATE-----|\s+/g, '');
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

/* ---------------- مفتاح الخدمة ---------------- */
let saCache = { at: 0, token: '', exp: 0 };

async function adminToken(env) {
  if (saCache.token && saCache.exp > Date.now() + 60_000) return saCache.token;
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claim = {
    iss: sa.client_email,
    sub: sa.client_email,
    aud: 'https://oauth2.googleapis.com/token',
    scope: 'https://www.googleapis.com/auth/datastore',
    iat: now,
    exp: now + 3600,
  };
  const enc = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unsigned = `${enc(header)}.${enc(claim)}`;
  const der = pemToDer(sa.private_key);
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned)));
  const jwt = `${unsigned}.${btoa(String.fromCharCode(...sig)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`,
  });
  if (!res.ok) throw new Error(`service account token failed: ${res.status}`);
  const data = await res.json();
  saCache = { token: data.access_token, exp: Date.now() + (data.expires_in || 3600) * 1000, at: Date.now() };
  return saCache.token;
}

const firestoreBase = (env, path = '') =>
  `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents${path ? `/${path}` : ''}`;

async function fsFetch(env, path, init = {}) {
  const token = await adminToken(env);
  const res = await fetch(firestoreBase(env, path), { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `firestore ${res.status}`);
  return data;
}

async function fsGet(env, path) {
  try { return fromFields((await fsFetch(env, path)).fields || {}); } catch { return null; }
}
async function fsCommit(env, writes) {
  return fsFetch(env, ':commit', { method: 'POST', body: JSON.stringify({ writes }) });
}
async function fsQuery(env, body) {
  const rows = await fsFetch(env, ':runQuery', { method: 'POST', body: JSON.stringify(body) });
  return (Array.isArray(rows) ? rows : []).filter((r) => r.document).map((r) => ({ id: r.document.name.split('/').pop(), ...fromFields(r.document.fields || {}) }));
}
async function isAdmin(env, uid) { return !!(await fsGet(env, `admins/${uid}`)); }

/* ---------------- ترميز Firestore ---------------- */
const toValue = (v) => {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  return { mapValue: { fields: toFields(v) } };
};
const toFields = (o = {}) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, toValue(v)]));
const fromValue = (v) => {
  if (!v || 'nullValue' in v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  if ('mapValue' in v) return fromFields(v.mapValue.fields || {});
  return null;
};
const fromFields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, fromValue(v)]));
const docName = (path) => `projects/-/databases/(default)/documents/${path}`;
const patch = (path, fields) => ({ update: { name: docName(path), fields: toFields(fields) }, updateMask: { fieldPaths: Object.keys(fields) } });
const transformAppend = (path, field, value) => ({ transform: { document: docName(path), fieldTransforms: [{ fieldPath: field, appendMissingElements: { values: [toValue(value)] } }] } });
const transformRemove = (path, field, value) => ({ transform: { document: docName(path), fieldTransforms: [{ fieldPath: field, removeAllFromArray: { values: [toValue(value)] } }] } });
const transformIncrement = (path, field, delta) => ({ transform: { document: docName(path), fieldTransforms: [{ fieldPath: field, increment: { integerValue: String(delta) } }] } });
const pickNumbers = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined && !Number.isNaN(Number(o[k]))).map((k) => [k, Math.max(0, Math.round(Number(o[k])))]));
