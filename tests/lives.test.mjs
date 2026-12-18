import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateLives } from '../js/core/lives.js';
const config = { maxLives: 5, lifeMinutes: 25 }, now = 1700000000000, step = 25 * 60000;
test('اكتمال القلوب يلغي المؤقت', () => {
 assert.deepEqual(calculateLives({ lives: 5, lifeAt: 123 }, config, now), { lives: 5, lifeAt: 0, timer: null });
});
test('القلب الناقص يبدأ مؤقتاً ثابتاً لا يعاد ضبطه عند كل قراءة', () => {
 const first = calculateLives({ lives: 4, lifeAt: 0 }, config, now);
 assert.equal(first.lifeAt, now + step); assert.equal(first.timer, '25:00');
 const second = calculateLives(first, config, now + 1000);
 assert.equal(second.lifeAt, first.lifeAt); assert.equal(second.timer, '24:59');
});
test('استرجاع القلوب المستحقة بعد الغياب دون تجاوز الحد', () => {
 const state = calculateLives({ lives: 1, lifeAt: now - step * 20 }, config, now);
 assert.deepEqual(state, { lives: 5, lifeAt: 0, timer: null });
});
test('لا تظهر 0:00 قبل استحقاق القلب', () => {
 assert.equal(calculateLives({ lives: 3, lifeAt: now + 100 }, config, now).timer, '0:01');
 assert.equal(calculateLives({ lives: 3, lifeAt: now }, config, now).lives, 4);
});
test('القيم التالفة لا تنتج NaN أو حلقة غير منتهية', () => {
 assert.deepEqual(calculateLives({ lives: NaN, lifeAt: NaN }, { maxLives: Infinity, lifeMinutes: -1 }, now), { lives: 5, lifeAt: 0, timer: null });
 const state = calculateLives({ lives: -10, lifeAt: 0 }, config, now);
 assert.equal(state.lives, 0); assert.equal(state.timer, '25:00');
});
