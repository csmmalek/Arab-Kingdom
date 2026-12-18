import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPair, SignJWT } from 'jose';
import { verifyFirebaseToken } from '../src/auth.js';

const { privateKey, publicKey } = await generateKeyPair('RS256');
const now = Math.floor(Date.now() / 1000);
const claims = { sub: 'test-user', aud: 'test-project', iss: 'https://securetoken.google.com/test-project', iat: now, exp: now + 3600, auth_time: now, email_verified: true };
const sign = (overrides = {}) => new SignJWT({ ...claims, ...overrides }).setProtectedHeader({ alg: 'RS256', kid: 'test' }).sign(privateKey);
test('توقيع Firebase صالح مع issuer وaudience والبريد المؤكد', async () => {
  assert.equal((await verifyFirebaseToken(await sign(), 'test-project', publicKey)).sub, 'test-user');
});
test('رفض مشروع آخر ورمز منتهي وبريد غير مؤكد ووقت مفقود', async () => {
  for (const change of [{ aud: 'other' }, { iss: 'https://attacker.example' }, { exp: now - 60 }, { email_verified: false }, { auth_time: undefined }, { iat: now + 500 }, { sub: '' }]) {
    await assert.rejects(() => sign(change).then((token) => verifyFirebaseToken(token, 'test-project', publicKey)));
  }
});
test('رفض التوقيع المزور دون قبول claims مفكوكة فقط', async () => {
  const token = await sign();
  const parts = token.split('.');
  parts[1] = Buffer.from(JSON.stringify({ ...claims, sub: 'victim' })).toString('base64url');
  await assert.rejects(() => verifyFirebaseToken(parts.join('.'), 'test-project', publicKey));
});
