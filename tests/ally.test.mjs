import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/core/engine.js';
import { generateLevel } from '../js/core/levels.js';
import { bestMove } from '../js/core/ally.js';

test('الصديق المساعد يختار حركة صالحة لكل المراحل المفحوصة', () => {
  for (let n = 1; n <= 500; n += 7) {
    const g = new Game(generateLevel(n));
    const mv = bestMove(g);
    assert.ok(Array.isArray(mv) && mv.length === 2, `level ${n}`);
    assert.ok(g.validSwap(mv[0], mv[1]) || mv[0] === mv[1], `level ${n}`);
  }
});
