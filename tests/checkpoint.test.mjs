import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/core/engine.js';
import { generateLevel } from '../js/core/levels.js';
import { checkpoint, restoreCheckpoint } from '../js/core/checkpoint.js';
test('round-trip resumes identical board and future random sequence', () => {
  const game = new Game(generateLevel(36), 876);
  game.swap(...game.possibleMoves()[0]); game.takeFrames();
  const data = checkpoint(game, 'owner', true);
  const restored = restoreCheckpoint(data, 'owner');
  assert.ok(restored.started);
  assert.deepEqual(restored.game.cells, game.cells);
  assert.equal(restored.game.moves, game.moves);
  for (let i = 0; i < 10; i++) assert.equal(restored.game.rng(), game.rng());
});
test('foreign, malformed, and unsupported checkpoints are discarded', () => {
  const data = checkpoint(new Game(generateLevel(1), 1), 'owner', false);
  assert.equal(restoreCheckpoint(data, 'other'), null);
  assert.equal(restoreCheckpoint({ ...data, version: 100 }, 'owner'), null);
  data.state.cells = []; assert.equal(restoreCheckpoint(data, 'owner'), null);
});
test('multi-cell giant restores shared damage identity', () => {
  const level = generateLevel(136, { blockers: [{ type: 'giant', r: 4, c: 3 }] });
  const game = new Game(level, 1);
  const result = restoreCheckpoint(checkpoint(game, 'p', false), 'p');
  assert.equal(result.game.cells[35].block, result.game.cells[36].block);
  assert.equal(result.game.cells[35].block, result.game.cells[43].block);
});
test('checkpoint supports existing full 500-level campaign and rejects out-of-range ids',()=>{
 for(const n of [251,301,401,500]){
  const game=new Game(generateLevel(n),987);game.swap(...game.possibleMoves()[0]);game.takeFrames();
  const data=checkpoint(game,'local',false),restored=restoreCheckpoint(data,'local');
  assert.ok(restored);assert.deepEqual(restored.game.cells,game.cells);assert.equal(restored.game.rng(),game.rng());
  data.level.id=501;assert.equal(restoreCheckpoint(data,'local'),null);
 }
});
