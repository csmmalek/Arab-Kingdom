import test from 'node:test';
import assert from 'node:assert/strict';
import { cellTransform, travelFrames, PIECE_TIME } from '../js/ui/piece-motion.js';
test('swaps preserve exact board coordinates', () => {
  assert.deepEqual(travelFrames(0, 9, 'swap'), [{ transform: 'translate(0%, 0%)' }, { transform: 'translate(100%, 100%)' }]);
});
test('fall explicitly travels from above the board and finishes at its cell', () => {
  const frames = travelFrames(-8, 16, 'fall');
  assert.equal(frames[0].transform, 'translate(0%, -100%)');
  assert.equal(cellTransform(-23), 'translate(100%, -300%)');
  assert.equal(frames.at(-1).transform, cellTransform(16));
  assert.equal(frames.at(-1).offset, 1);
  assert.ok(PIECE_TIME.fall > PIECE_TIME.swap);
});
