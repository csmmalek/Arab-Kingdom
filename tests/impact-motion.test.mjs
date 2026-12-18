import { test } from 'node:test';
import assert from 'node:assert/strict';
import { removalFrames } from '../js/ui/impact-motion.js';
import { planEffects } from '../js/ui/fx-timeline.js';

test('القطع تتطاير مع اتجاه الصاروخ يميناً ويساراً', () => {
  const left = removalFrames({ type: 'row', r: 3, from: 27 }, 25).at(-1).transform;
  const right = removalFrames({ type: 'row', r: 3, from: 27 }, 29).at(-1).transform;
  assert.match(left, /translate\(-24px,0px\)/);
  assert.match(right, /translate\(24px,0px\)/);
});
test('الانفجار يدفع القطع بعيداً عن مركزه ولا يغيّر إحداثيات المحرك', () => {
  const fx = { type: 'blast', cell: 27, radius: 2 }, copy = structuredClone(fx);
  assert.match(removalFrames(fx, 28).at(-1).transform, /translate\(20px,0px\)/);
  assert.match(removalFrames(fx, 19).at(-1).transform, /translate\(0px,-20px\)/);
  assert.deepEqual(fx, copy);
});
test('كرة الضوء لها نبضة انكماش مختلفة عن مسار الصاروخ', () => {
  const frames = removalFrames({ type: 'zap', from: 27, to: [20] }, 20);
  assert.equal(frames[1].transform, 'scale(1.2)');
  assert.equal(frames.at(-1).opacity, 0);
});
test('التأثيرات المنطلقة من نفس المصدر لا تؤخر بعضها ذاتياً', () => {
  const plan = planEffects([{ type: 'row', from: 27, r: 3 }, { type: 'col', from: 27, c: 3 }]);
  assert.deepEqual(plan.scheduled.map((s) => s.start), [0, 0]);
  assert.equal(plan.impacts.get(25).type, 'row');
  assert.equal(plan.impacts.get(19).type, 'col');
});
