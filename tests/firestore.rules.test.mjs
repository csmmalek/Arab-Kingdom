import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const rules = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

test('قواعد Firestore تبدأ برفض افتراضي شامل وتستخدم rules_version = 2', () => {
  assert.match(rules, /^rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

test('العميل ممنوع من تعديل الرصيد والمحفظة والمستوى والنجوم والحظر', () => {
  assert.match(rules, /isValidUserCosmeticUpdate/);
  for (const field of ['coins', 'gems', 'stars', 'level', 'lives', 'frames', 'boosters', 'helpers', 'clanId', 'clanRole', 'banned']) {
    assert.ok(rules.includes(`data.${field} == prev.${field}`), `missing immutable guard for ${field}`);
  }
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['name', 'avatar', 'frame', 'updatedAt'\]\)/);
});

test('خصوصية أرقام الهواتف والرسائل الخاصة ودردشة الكلان والبلاغات والمعاملات', () => {
  // Gem orders (phone numbers) isolated to owner or admin
  assert.match(rules, /match \/gem_orders\/\{orderId\}[\s\S]*?resource\.data\.uid == request\.auth\.uid \|\| isAdmin\(\)/);
  assert.match(rules, /match \/gem_orders\/\{orderId\}[\s\S]*?allow write: if false;/);

  // Private info (email/phone) isolated to owner or admin
  assert.match(rules, /match \/private\/\{docId\}[\s\S]*?request\.auth\.uid == uid \|\| isAdmin\(\)/);

  // DM messages strictly restricted to thread participants
  assert.match(rules, /match \/dm_threads\/\{threadId\}[\s\S]*?isDmParticipant\(threadId\)/);

  // Clan chat & help requests strictly restricted to clan members
  assert.match(rules, /match \/help_requests\/\{helpId\}[\s\S]*?isClanMember\(clanId\)/);
  assert.match(rules, /match \/messages\/\{messageId\}[\s\S]*?isClanMember\(clanId\)/);

  // Reports & transactions isolated
  assert.match(rules, /match \/reports\/\{reportId\}[\s\S]*?resource\.data\.reporterUid == request\.auth\.uid \|\| isAdmin\(\)/);
  assert.match(rules, /match \/transactions\/\{txId\}[\s\S]*?resource\.data\.uid == request\.auth\.uid \|\| isAdmin\(\)/);

  // Server-only idempotency, rate limits, level sessions, and admin role check requires email_verified
  assert.match(rules, /match \/level_sessions\/\{sessionId\}[\s\S]*?allow list, write: if false;/);
  assert.match(rules, /match \/rate_limits\/\{key\}[\s\S]*?allow read, write: if false;/);
  assert.match(rules, /match \/idempotency\/\{key\}[\s\S]*?allow read, write: if false;/);
  assert.match(rules, /function isAdmin\(\) \{\s*return isVerifiedUser\(\) && exists\(/);
});

test('اجتياز فحص ESLint الأمني لقواعد Firestore بدون أخطاء', () => {
  const eslintBin = new URL('../functions/node_modules/.bin/eslint', import.meta.url).pathname;
  const cfgPath = new URL('../functions/eslint.config.mjs', import.meta.url).pathname;
  const rulesPath = new URL('../firestore.rules', import.meta.url).pathname;
  execFileSync(eslintBin, ['-c', cfgPath, rulesPath], { stdio: 'pipe' });
});
