import { test } from 'node:test';
import assert from 'node:assert/strict';
import { impactDelay, planEffects, FX_TIME } from '../js/ui/fx-timeline.js';

test('الصاروخ يصل للخلايا القريبة قبل البعيدة ولا يضرب صفاً آخر', () => {
  const rocket = { type: 'row', r: 3, from: 27 };
  assert.ok(impactDelay(rocket, 28) < impactDelay(rocket, 31));
  assert.equal(impactDelay(rocket, 19), null);
});
test('هدف المروحة يبقى حتى لحظة انتهاء الرحلة', () => {
  assert.equal(impactDelay({ type: 'fly', from: 0, to: 63 }, 63), FX_TIME.flight);
  assert.equal(impactDelay({ type: 'fly', from: 0, to: 63 }, 62), null);
});
test('المساعدة المحمولة لا تنفجر قبل وصول المروحة', () => {
  const plan = planEffects([{ type: 'fly', from: 0, to: 63 }, { type: 'blast', cell: 63, radius: 2 }]);
  assert.equal(plan.scheduled[1].start, FX_TIME.flight);
  assert.ok(plan.hits.get(62) > FX_TIME.flight);
});
test('الانفجار يبدأ من المركز وينتشر للخارج', () => {
  const blast = { type: 'blast', cell: 27, radius: 2 };
  assert.ok(impactDelay(blast, 27) < impactDelay(blast, 29));
  assert.equal(impactDelay(blast, 63), null);
});
test('المؤثرات لا تعدل بيانات المحاكاة أو نتائجها', () => {
  const effects = [{ type: 'zap', from: 0, to: [1, 9, 63] }];
  const before = structuredClone(effects);
  const plan = planEffects(effects);
  assert.deepEqual(effects, before);
  assert.ok(plan.duration >= plan.hits.get(63));
  assert.equal(plan.hits.has(5), false);
});
test('المصدر الافتراضي للصواريخ المركبة يطابق موضع الرسم', () => {
  assert.equal(impactDelay({ type: 'row', r: 3 }, 27), FX_TIME.charge);
  assert.equal(impactDelay({ type: 'col', c: 3 }, 27), FX_TIME.charge);
});
test('كرة الضوء لا تزيل أي هدف قبل تحديد جميع الأهداف، وتزيلها مع المصدر معًا', () => {
  const f = { type: 'zap', from: 27, to: [0, 4, 9, 63] };
  const release = FX_TIME.charge + 4 * FX_TIME.zapStep + FX_TIME.zapHold;
  for (const cell of [27, ...f.to]) assert.equal(impactDelay(f, cell), release);
  assert.equal(impactDelay(f, 1), null);
  const plan = planEffects([f, { type: 'blast', cell: 63, radius: 1 }]);
  assert.equal(plan.scheduled[1].start, release);
});
test('double-light charges before its wave and activates chained helpers at impact',()=>{
 const fx={type:'blast',cell:27,radius:8};
 assert.equal(impactDelay(fx,27),FX_TIME.novaCharge);
 assert.ok(impactDelay(fx,63)>FX_TIME.novaCharge);
 const plan=planEffects([fx,{type:'row',r:7,from:63}]);
 assert.equal(plan.scheduled[1].start,impactDelay(fx,63));
});
test('carried help is visual metadata, not a mutation of simulation effects',()=>{
 const list=[{type:'fly',from:0,to:63},{type:'blast',cell:63,radius:2}];
 const before=structuredClone(list),plan=planEffects(list);
 assert.equal(plan.scheduled[0].carry,'tnt');assert.deepEqual(list,before);
});
