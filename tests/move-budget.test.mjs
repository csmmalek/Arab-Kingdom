import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLevel } from '../js/core/levels.js';
import { MOVES } from '../js/core/moves-table.js';
test('all 250 stages have bounded, no more generous move budgets', () => {
  for (let n = 1; n <= 250; n++) {
    const level = generateLevel(n);
    assert.ok(level.moves >= 14 && level.moves <= 34, `level ${n}`);
    assert.ok(level.moves <= MOVES[n - 1], `level ${n} does not gain moves`);
    assert.deepEqual(level, generateLevel(n));
  }
});
test('reviewed heavy stages reduce obstacle stacking instead of adding moves', () => {
  for (const [n, caps] of [[153, { safe: 3, shield: 3, gate: 3 }], [201, { stone: 6, giant: 1, trap: 3 }], [208, { snow: 6, glaze: 2, crystal: 3 }], [212, { candle: 3, trap: 3, shield: 3 }], [216, { trap: 3, armored: 3, crystal: 3 }]]) {
    const level = generateLevel(n);
    for (const [type, cap] of Object.entries(caps)) assert.ok(level.blockers.filter(b => b.type === type).length <= cap);
    assert.ok(level.moves <= 34);
  }
});
