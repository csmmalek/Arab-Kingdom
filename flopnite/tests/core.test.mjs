import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PLAYERS,
  buildWall,
  createGame,
  damagePlayer,
  fireWeapon,
  getAlivePlayers,
  updateGame,
  updateStorm,
} from '../js/core.js';

test('creates a full solo lobby with one human and eleven bots', () => {
  const state = createGame({ seed: 7, playerName: 'Tester' });
  assert.equal(state.players.length, MAX_PLAYERS);
  assert.equal(state.players.filter((player) => player.isPlayer).length, 1);
  assert.equal(state.players[0].name, 'Tester');
  assert.equal(getAlivePlayers(state).length, MAX_PLAYERS);
});

test('player movement changes position without leaving the arena', () => {
  const state = createGame({ seed: 8, botCount: 1 });
  const player = state.players[0];
  const startX = player.x;
  updateGame(state, 0.016, { moveX: 1, moveY: 0 });
  assert.ok(player.x > startX);
  assert.ok(player.x >= player.radius && player.x <= state.width - player.radius);
});

test('weapons create projectiles and respect cooldown', () => {
  const state = createGame({ seed: 9, botCount: 1 });
  const player = state.players[0];
  const bullets = fireWeapon(state, player, 0);
  assert.equal(bullets.length, 1);
  assert.equal(state.bullets.length, 1);
  assert.ok(player.fireCooldown > 0);
  assert.deepEqual(fireWeapon(state, player, 0), []);
});

test('building spends materials and creates a wall', () => {
  const state = createGame({ seed: 10, botCount: 1 });
  const player = state.players[0];
  const wall = buildWall(state, player, 0);
  assert.ok(wall);
  assert.equal(player.buildMaterials, 25);
  assert.equal(state.walls.length, 1);
  assert.equal(wall.health, 100);
});

test('storm damages players outside the safe circle', () => {
  const state = createGame({ seed: 11, botCount: 1 });
  const player = state.players[0];
  player.x = state.storm.x + state.storm.radius + 100;
  player.y = state.storm.y;
  const effectiveHealth = player.health + player.shield;
  updateStorm(state, 1);
  assert.ok(player.health + player.shield < effectiveHealth);
});

test('last surviving player wins and receives a placement bonus', () => {
  const state = createGame({ seed: 12, botCount: 1 });
  const player = state.players[0];
  const bot = state.players[1];
  damagePlayer(state, bot, 1000, player);
  assert.equal(state.status, 'won');
  assert.equal(state.placement, 1);
  assert.equal(state.kills, 1);
  assert.ok(state.score >= 1000);
});
