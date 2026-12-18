import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cloudProfile } from '../js/core/cloud-profile.js';
const profile = { name: 'Player', level: 1, stars: 0, coins: 2000, lives: 5, lifeAt: 0, boosters: { hammer: 1, arrow: 2, cannon: 3, shuffle: 4 } };
test('النسخة السحابية تستبعد هوية الحساب ولوحة الإدارة والإعدادات', () => {
  const result = cloudProfile({ ...profile, id: 'other-user', email: 'private', admin: true, overrides: { config: {} } });
  for (const key of ['id', 'email', 'admin', 'overrides']) assert.equal(result[key], undefined);
  assert.equal(result.avatar, 3);
});
test('رفض الحفظ التالف والعدادات السالبة والمرحلة خارج النطاق', () => {
  for (const change of [{ level: 251 }, { stars: 1.5 }, { coins: -1 }, { lives: 6 }, { lifeAt: NaN }, { boosters: {} }, { name: '' }]) assert.throws(() => cloudProfile({ ...profile, ...change }));
});
test('قراءة النسخة لا تعدل بيانات اللاعب الأصلية', () => {
  const original = structuredClone(profile);
  const result = cloudProfile(original); result.boosters.hammer = 100;
  assert.equal(original.boosters.hammer, 1);
});
test('backup includes gems and best stage stars without permitting invalid balances', () => {
  const result = cloudProfile({ ...profile, gems: 50, levelStars: { 1: 3, 20: 2 } });
  assert.equal(result.gems, 50); assert.deepEqual(result.levelStars, { 1: 3, 20: 2 });
  for (const extra of [{ gems: -1 }, { levelStars: { 251: 1 } }, { levelStars: { 1: 4 } }]) assert.throws(() => cloudProfile({ ...profile, ...extra }));
  assert.equal('gems' in cloudProfile(profile), false); // old backups preserve the current gem balance on import
});
