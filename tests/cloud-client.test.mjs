import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CLOUD } from '../js/config/cloud.js';
import { cloudSignIn, cloudSignOut, cloudUser, cloudSaveRequest } from '../js/ui/cloud-client.js';
const originalFetch = globalThis.fetch;
const originalConfig = { ...CLOUD };
afterEach(() => { globalThis.fetch = originalFetch; Object.assign(CLOUD, originalConfig); cloudSignOut(); });
const json = (data) => new Response(JSON.stringify(data), { status: 200 });
function configure() { Object.assign(CLOUD, { enabled: true, firebaseApiKey: 'test-key', firebaseProjectId: 'test-project', workerUrl: 'https://api.example' }); }
test('الربط المعطل لا يرسل طلبات أو بيانات لاعب', async () => {
  let called = false; globalThis.fetch = async () => { called = true; };
  await assert.rejects(() => cloudSignIn('test@example.com', 'password'), /NOT_CONFIGURED/);
  assert.equal(called, false);
});
test('الحفظ يرسل Bearer token وخروج الحساب يمحو الجلسة', async () => {
  configure(); let request;
  globalThis.fetch = async (url, options) => {
    if (url.includes('identitytoolkit')) return json({ localId: 'test-user', email: 'test@example.com', idToken: 'test-token', refreshToken: 'test-refresh', expiresIn: '3600' });
    request = options; return json({ save: null, version: 0 });
  };
  await cloudSignIn('test@example.com', 'password');
  await cloudSaveRequest();
  assert.equal(request.headers.authorization, 'Bearer test-token');
  assert.equal(cloudUser().uid, 'test-user');
  cloudSignOut(); assert.equal(cloudUser(), null);
  await assert.rejects(() => cloudSaveRequest(), /UNAUTHENTICATED/);
});
test('نتيجة طلب حساب خرج لا تُطبق بعد تبديل الجلسة', async () => {
  configure(); let release, started;
  const ready = new Promise((resolve) => { started = resolve; });
  globalThis.fetch = async (url) => {
    if (url.includes('identitytoolkit')) return json({ localId: 'test-user', email: 'test@example.com', idToken: 'test-token', refreshToken: 'test-refresh', expiresIn: '3600' });
    started(); return new Promise((resolve) => { release = () => resolve(json({ version: 1, save: {} })); });
  };
  await cloudSignIn('test@example.com', 'password');
  const pending = cloudSaveRequest(); await ready;
  cloudSignOut(); release();
  await assert.rejects(() => pending, /SESSION_CHANGED/);
});
