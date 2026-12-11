import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PACKS, buildPacks, packById, usd, BASE } from '../js/core/pricing.js';
import { PRIZES, pickPrize, targetRotation, landedIndex, applyPrize, totalWeight, SEGMENTS } from '../js/core/wheel.js';

test('أول باقة جواهر: 100 جوهرة مقابل 0.99$', () => {
  assert.deepEqual({ gems: PACKS[0].gems, usd: PACKS[0].usd }, { gems: BASE.gems, usd: BASE.usd });
  assert.equal(usd(PACKS[0].usd), '$0.99');
});

test('عدد الجواهر يتزايد وسعر الجوهرة ينخفض 10% مع كل باقة', () => {
  for (let i = 1; i < PACKS.length; i++) {
    assert.ok(PACKS[i].gems > PACKS[i - 1].gems, `pack ${i}`);
    const ratio = PACKS[i].perGem / PACKS[i - 1].perGem;
    assert.ok(Math.abs(ratio - 0.9) < 0.02, `pack ${i} ratio ${ratio}`);
    assert.equal(PACKS[i].discount, Math.round((1 - 0.9 ** i) * 100 + 1e-9));
  }
});

test('كل باقة أرخص من سعرها الأساسي ومُقرَّبة للسينت', () => {
  for (const p of PACKS) {
    assert.ok(p.usd <= p.base, p.id);
    if (p.gems > BASE.gems) assert.ok(p.usd < p.base, p.id);
    assert.ok(Math.abs(Math.round(p.usd * 100) - p.usd * 100) < 1e-6);
    assert.ok(p.usd > 0);
  }
  assert.equal(packById('gems-1000').gems, 1000);
  assert.equal(packById('nope'), null);
  assert.equal(buildPacks([100, 200]).length, 2);
});

test('العجلة: الأوزان موجبة وكل جائزة قابلة للاختيار', () => {
  assert.equal(PRIZES.length, SEGMENTS);
  assert.ok(totalWeight() > 0);
  const hits = new Set();
  for (let k = 0; k < 5000; k++) hits.add(pickPrize(k / 5000).id);
  assert.equal(hits.size, PRIZES.length);
  assert.equal(pickPrize(0).id, PRIZES[0].id);
  assert.equal(pickPrize(0.999999).id, PRIZES.at(-1).id);
});

test('الزاوية النهائية تحدد الجائزة الصحيحة لكل قطاع', () => {
  for (let i = 0; i < SEGMENTS; i++) {
    for (const jitter of [-12, 0, 12]) {
      const rot = targetRotation(i, 6, jitter);
      assert.equal(landedIndex(rot), i, `segment ${i} jitter ${jitter}`);
    }
  }
});

test('تطبيق الجوائز يحترم سقف القلوب ويحوّلها لعملات عند الامتلاء', () => {
  const p = { lives: 3 };
  assert.equal(applyPrize({ type: 'lives', amount: 3 }, p, 5).lives, 2);
  const full = applyPrize({ type: 'lives', amount: 3 }, { lives: 5 }, 5);
  assert.equal(full.lives, 0);
  assert.equal(full.coins, 120);
  assert.equal(applyPrize({ type: 'gems', amount: 15 }, p, 5).gems, 15);
  assert.equal(applyPrize({ type: 'booster', booster: 'hammer' }, p, 5).booster, 'hammer');
});
