import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toFields, fromFields, parseDoc, queryBody, patchWrite, updateWrite, appendTransform, incrementTransform, removeTransform, collectionUrl } from '../js/core/firestore.js';
import { validateConfig } from '../js/core/backend.js';

test('ترميز قيم Firestore ذهاباً وإياباً', () => {
  const src = { name: 'أحمد', level: 12, ratio: 1.5, active: true, frame: '', clanId: 'C-1', tags: ['a', 'b'], nested: { x: 1, y: 'z' }, empty: null };
  const back = fromFields(toFields(src));
  assert.deepEqual(back, src);
  assert.equal(toFields(src).level.integerValue, '12');
  assert.equal(toFields(src).ratio.doubleValue, 1.5);
  assert.deepEqual(toFields(src).tags.arrayValue.values.map((v) => v.stringValue), ['a', 'b']);
});

test('تحليل مستند Firestore مع المعرّف', () => {
  const doc = { name: 'projects/p/databases/(default)/documents/users/uid1', fields: { name: { stringValue: 'Ice' }, stars: { integerValue: '40' } } };
  assert.deepEqual(parseDoc(doc), { id: 'uid1', name: 'Ice', stars: 40 });
  assert.equal(parseDoc(null), null);
});

test('بناء استعلام المتصدرين', () => {
  assert.deepEqual(queryBody({ collection: 'users', orderBy: 'stars', limit: 20 }), {
    structuredQuery: { from: [{ collectionId: 'users' }], limit: 20, orderBy: [{ field: { fieldPath: 'stars' }, direction: 'DESCENDING' }] },
  });
});

test('كتابات ذرّية للتحالف', () => {
  const inc = incrementTransform('clans/C-1', 'memberCount', 1);
  assert.equal(inc.transform.fieldTransforms[0].increment.integerValue, '1');
  const app = appendTransform('clans/C-1', 'members', 'uid1');
  assert.deepEqual(app.transform.fieldTransforms[0].appendMissingElements.values, [{ stringValue: 'uid1' }]);
  const rem = removeTransform('clans/C-1', 'members', 'uid1');
  assert.deepEqual(rem.transform.fieldTransforms[0].removeAllFromArray.values, [{ stringValue: 'uid1' }]);
  const patch = patchWrite('users/uid1', { clanId: 'C-1' });
  assert.deepEqual(patch.updateMask.fieldPaths, ['clanId']);
  assert.deepEqual(updateWrite('users/uid1', { a: 1 }).update.fields.a, { integerValue: '1' });
  assert.match(collectionUrl('p1', 'clans/C-1'), /projects\/p1\/databases\/\(default\)\/documents\/clans\/C-1$/);
  assert.match(collectionUrl('p1', ':commit'), /documents\/:commit$/);
  assert.match(collectionUrl('p1', ':runQuery'), /documents\/:runQuery$/);
});

test('التحقق من إعداد Firebase', () => {
  assert.equal(validateConfig({}).ok, true);
  assert.equal(validateConfig({ apiKey: 'short', projectId: 'Bad Project' }).ok, false);
  assert.equal(validateConfig({ apiKey: 'AIza' + 'x'.repeat(32), projectId: 'arab-kingdom' }).ok, true);
  assert.equal(validateConfig({ workerUrl: 'http://insecure.example' }).ok, false);
  assert.equal(validateConfig({ workerUrl: 'https://arab-kingdom-api.me.workers.dev' }).ok, true);
});
