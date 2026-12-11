import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createWorker } from '../src/worker.js';

const profile = { name: 'Player', avatar: 3, level: 7, stars: 12, coins: 2000, lives: 4, lifeAt: 0, boosters: { hammer: 1, arrow: 1, cannon: 1, shuffle: 1 } };
function setup() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../migrations/0001_backups.sql', import.meta.url), 'utf8'));
  const DB = { prepare(query) { return { bind(...args) { const stmt = sql.prepare(query); return {
    async first() { return stmt.get(...args) || null; }, async run() { return { meta: stmt.run(...args) }; },
  }; } }; } };
  const worker = createWorker(async (token) => { if (!['alice', 'bob'].includes(token)) throw new Error('bad'); return { sub: token }; });
  const env = { DB, FIREBASE_PROJECT_ID: 'test-project', ALLOWED_ORIGINS: 'https://localhost' };
  const request = (method, data, user = 'alice', origin = 'https://localhost') => worker.fetch(new Request('https://api.example/v1/save', {
    method, headers: { authorization: `Bearer ${user}`, 'content-type': 'application/json', origin },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  }), env);
  return { request, worker, env, sql };
}
test('عزل الحسابات: uid من JWT وليس من جسم الطلب', async () => {
  const { request, sql } = setup();
  assert.equal((await request('PUT', { profile, version: 0, uid: 'bob' })).status, 200);
  assert.equal((await (await request('GET', undefined, 'bob')).json()).save, null);
  assert.equal((await (await request('GET')).json()).save.profile.level, 7);
  sql.close();
});
test('حماية التعارض: إعادة الطلب القديم لا تستبدل التقدم الأحدث', async () => {
  const { request, sql } = setup();
  assert.equal((await request('PUT', { profile, version: 0 })).status, 200);
  assert.equal((await request('PUT', { profile, version: 0 })).status, 409);
  assert.equal((await request('PUT', { profile: { ...profile, level: 9 }, version: 1 })).status, 200);
  assert.equal((await request('PUT', { profile, version: 1 })).status, 409);
  assert.equal((await request('DELETE', { version: 1 })).status, 409);
  assert.equal((await request('DELETE', { version: 2 })).status, 200);
  sql.close();
});
test('رفض المصدر غير المسموح والهوية غير الصحيحة', async () => {
  const { request, sql } = setup();
  assert.equal((await request('GET', undefined, 'alice', 'https://evil.example')).status, 403);
  assert.equal((await request('GET', undefined, 'bad')).status, 401);
  const response = await request('OPTIONS');
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://localhost');
  sql.close();
});
test('التحقق من المحتوى وحجم التدفق وعدم تخزين صلاحيات العميل', async () => {
  const { request, sql } = setup();
  assert.equal((await request('PUT', { profile: { ...profile, coins: -1 }, version: 0 })).status, 400);
  assert.equal((await request('PUT', { profile, version: 0, pad: 'x'.repeat(17000) })).status, 413);
  assert.equal((await request('PUT', { profile: { ...profile, admin: true, email: 'secret' }, version: 0 })).status, 200);
  const saved = (await (await request('GET')).json()).save.profile;
  assert.equal(saved.admin, undefined); assert.equal(saved.email, undefined);
  sql.close();
});
test('الخدمة غير المضبوطة لا تفتح الحفظ دون مصادقة', async () => {
  const { worker, sql } = setup();
  const response = await worker.fetch(new Request('https://api.example/v1/save'), {});
  assert.equal(response.status, 503); sql.close();
});
test('الحذف ثم إنشاء نسخة جديدة لا يسمح لجهاز قديم بالكتابة فوقها', async () => {
  const { request, sql } = setup();
  await request('PUT', { profile, version: 0 });
  await request('DELETE', { version: 1 });
  const deleted = await (await request('GET')).json();
  assert.equal(deleted.save, null); assert.equal(deleted.version, 2);
  assert.equal((await request('PUT', { profile, version: 2 })).status, 200);
  assert.equal((await request('PUT', { profile, version: 1 })).status, 409);
  sql.close();
});
