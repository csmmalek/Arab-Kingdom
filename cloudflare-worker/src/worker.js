import { verifyFirebaseToken } from './auth.js';
import { cloudProfile } from '../../js/core/cloud-profile.js';

const LIMIT = 16384;
async function readBody(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new Error('INVALID_BODY');
  if (Number(request.headers.get('content-length')) > LIMIT) throw new Error('PAYLOAD_TOO_LARGE');
  if (!request.body) throw new Error('INVALID_BODY');
  const reader = request.body.getReader();
  const chunks = []; let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > LIMIT) { await reader.cancel(); throw new Error('PAYLOAD_TOO_LARGE'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error('INVALID_BODY'); }
}

// dependency injection للاختبارات فقط؛ المسار المنشور يستخدم تحقق JWT الحقيقي.
export function createWorker(verify = verifyFirebaseToken) {
  return {
    async fetch(request, env) {
      const origin = request.headers.get('origin');
      const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
      const cors = origin && allowed.includes(origin) ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {};
      const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: {
        ...cors, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
      } });
      if (origin && !allowed.includes(origin)) return json({ error: 'ORIGIN_DENIED' }, 403);
      const path = new URL(request.url).pathname;
      if (path === '/health' && request.method === 'GET') return json({ service: 'arab-kingdom-cloud-backup', ok: true, configured: Boolean(env.DB && env.FIREBASE_PROJECT_ID) });
      if (path !== '/v1/save') return json({ error: 'NOT_FOUND' }, 404);
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors,
        'access-control-allow-methods': 'GET, PUT, DELETE, OPTIONS', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '600',
      } });
      if (!['GET', 'PUT', 'DELETE'].includes(request.method)) return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
      if (!env.FIREBASE_PROJECT_ID || !env.DB) return json({ error: 'NOT_CONFIGURED' }, 503);
      const auth = request.headers.get('authorization') || '';
      if (!auth.startsWith('Bearer ') || auth.length > 10000) return json({ error: 'UNAUTHENTICATED' }, 401);
      let user;
      try { user = await verify(auth.slice(7), env.FIREBASE_PROJECT_ID); }
      catch { return json({ error: 'UNAUTHENTICATED' }, 401); }
      try {
        // لا يُقبل uid من الطلب إطلاقاً؛ المفتاح مأخوذ من JWT موثّق فقط.
        const uid = user.sub;
        if (request.method === 'GET') {
          const row = await env.DB.prepare('SELECT profile, version, updated_at FROM player_backups WHERE uid = ?').bind(uid).first();
          return json({ version: row?.version ?? 0, save: row?.profile ? { profile: JSON.parse(row.profile), version: row.version, updatedAt: row.updated_at } : null });
        }
        const body = await readBody(request);
        if (!body || !Number.isSafeInteger(body.version) || body.version < 0 || body.version >= 2147483647) return json({ error: 'INVALID_VERSION' }, 400);
        if (request.method === 'DELETE') {
          const result = await env.DB.prepare('UPDATE player_backups SET profile = NULL, version = version + 1, updated_at = ? WHERE uid = ? AND version = ? AND profile IS NOT NULL').bind(new Date().toISOString(), uid, body.version).run();
          return result.meta.changes ? json({ ok: true, version: body.version + 1 }) : json({ error: 'CONFLICT' }, 409);
        }
        const profile = cloudProfile(body.profile);
        const now = new Date().toISOString();
        // compare-and-swap ذري: يحمي من استبدال نسخة أحدث من جهاز آخر.
        const result = body.version === 0
          ? await env.DB.prepare('INSERT INTO player_backups (uid, profile, version, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT(uid) DO NOTHING').bind(uid, JSON.stringify(profile), now).run()
          : await env.DB.prepare('UPDATE player_backups SET profile = ?, version = version + 1, updated_at = ? WHERE uid = ? AND version = ?').bind(JSON.stringify(profile), now, uid, body.version).run();
        if (!result.meta.changes) return json({ error: 'CONFLICT' }, 409);
        return json({ version: body.version + 1, updatedAt: now });
      } catch (error) {
        const code = error.message;
        if (['INVALID_BODY', 'INVALID_PROFILE', 'PAYLOAD_TOO_LARGE'].includes(code)) return json({ error: code }, code === 'PAYLOAD_TOO_LARGE' ? 413 : 400);
        // لا نعيد رسائل SQL أو JWT أو بيانات شخصية للمستخدم.
        return json({ error: 'SERVER_ERROR' }, 500);
      }
    },
  };
}
export default createWorker();
