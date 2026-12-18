import { test } from 'node:test';
import assert from 'node:assert/strict';
import { purchase, winReward } from '../js/core/economy.js';
import { CONFIG } from '../js/config/game.js';
const player = () => ({ coins: 2000, lives: 5, lifeAt: 123, boosters: { hammer: 0, arrow: 0, cannon: 0, shuffle: 0 } });

test('لا تُخصم عملات لتعبئة القلوب الممتلئة', () => {
  const p = player(), before = structuredClone(p);
  assert.equal(purchase(p, 'lives', CONFIG), 'full');
  assert.deepEqual(p, before);
});
test('تعبئة القلوب الناقصة تخصم مرة وتلغي المؤقت', () => {
  const p = player(); p.lives = 2;
  assert.equal(purchase(p, 'lives', CONFIG), 'ok');
  assert.equal(p.lives, CONFIG.maxLives);
  assert.equal(p.lifeAt, 0);
  assert.equal(p.coins, 2000 - CONFIG.prices.lives);
  const balance = p.coins;
  assert.equal(purchase(p, 'lives', CONFIG), 'full');
  assert.equal(p.coins, balance);
});
test('لا تتغير المحفظة أو الأدوات عند نقص العملات', () => {
  const p = player(); p.coins = 10;
  const before = structuredClone(p);
  assert.equal(purchase(p, 'cannon', CONFIG), 'funds');
  assert.deepEqual(p, before);
});
test('الحزمة تمنح واحدة من كل مساعدة بسعر الخصم', () => {
  const p = player();
  assert.equal(purchase(p, 'bundle', CONFIG), 'ok');
  assert.deepEqual(Object.values(p.boosters), [1, 1, 1, 1]);
  assert.equal(p.coins, 2000 - Math.round((300 + 400 + 600 + 200) * .75));
});
test('المساعدة غير المخزنة سابقاً تبدأ من واحد وليس NaN', () => {
  const p = player(); delete p.boosters.hammer;
  assert.equal(purchase(p, 'hammer', CONFIG), 'ok');
  assert.equal(p.boosters.hammer, 1);
});
test('رفض المنتجات غير المعروفة والأسعار غير الصالحة', () => {
  for (const value of [NaN, -1, Infinity, undefined]) {
    const p = player(), before = structuredClone(p);
    assert.equal(purchase(p, 'hammer', { ...CONFIG, prices: { ...CONFIG.prices, hammer: value } }), 'invalid');
    assert.deepEqual(p, before);
  }
  assert.equal(purchase(player(), 'unknown', CONFIG), 'invalid');
});

test('رفض رصيد أو مخزون تالف دون خصم العملات', () => {
  for (const change of [{ coins: NaN }, { coins: '2000' }, { boosters: { hammer: -1 } }, { boosters: { hammer: '2' } }]) {
    const p = { ...player(), ...change }, before = structuredClone(p);
    assert.equal(purchase(p, 'hammer', CONFIG), 'invalid');
    assert.deepEqual(p, before);
  }
});
test('شراء المساعدات لا يقبل أسعار العملات الكسرية', () => {
 const p = player();
 assert.equal(purchase(p, 'hammer', { ...CONFIG, prices: { ...CONFIG.prices, hammer: .5 } }), 'invalid');
 assert.equal(p.coins, 2000);
});

test('win rewards cannot farm stars by replaying the same result', () => {
  assert.deepEqual(winReward(0, 2, 10, CONFIG), { stars: 2, coins: 100 });
  assert.deepEqual(winReward(2, 2, 10, CONFIG), { stars: 0, coins: 25 });
  assert.deepEqual(winReward(2, 3, 10, CONFIG), { stars: 1, coins: 25 });
  assert.throws(() => winReward(0, 8, 10, CONFIG));
});
