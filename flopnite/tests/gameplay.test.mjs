import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStructure,
  buildWall,
  createGame,
  equipWeapon,
  fireWeapon,
  giveWeapon,
  startReload,
  updateGame,
  useHealingItem,
} from '../js/core.js';

function advance(state, seconds) {
  const steps = Math.ceil(seconds / 0.05);
  for (let index = 0; index < steps; index += 1) updateGame(state, 0.05, {});
}

test('rifle magazines reload from reserve ammunition', () => {
  const state = createGame({ seed: 21, botCount: 0 });
  state.pickups = [];
  const player = state.players[0];
  giveWeapon(player, 'rifle', 30, 90);
  equipWeapon(player, 'rifle');
  for (let index = 0; index < 30; index += 1) {
    player.fireCooldown = 0;
    fireWeapon(state, player, 0);
  }
  assert.equal(player.ammo, 0);
  assert.equal(player.reserveAmmo, 90);
  assert.equal(startReload(state, player), true);
  advance(state, 2.3);
  assert.equal(player.reloading, false);
  assert.equal(player.ammo, 30);
  assert.equal(player.reserveAmmo, 60);
});

test('bandages heal over the source-compatible channel time', () => {
  const state = createGame({ seed: 22, botCount: 0 });
  state.pickups = [];
  const player = state.players[0];
  player.health = 50;
  assert.equal(useHealingItem(state, player, 'bandage'), true);
  assert.equal(player.healingItems.bandage, 0);
  advance(state, 3.4);
  assert.equal(player.health, 65);
  assert.equal(player.healing, null);
});

test('weapon switching preserves each magazine and reserve', () => {
  const state = createGame({ seed: 25, botCount: 0 });
  state.pickups = [];
  const player = state.players[0];
  giveWeapon(player, 'rifle', 17, 40);
  equipWeapon(player, 'rifle');
  player.ammo = 11;
  player.reserveAmmo = 32;
  equipWeapon(player, 'pistol');
  equipWeapon(player, 'rifle');
  assert.equal(player.ammo, 11);
  assert.equal(player.reserveAmmo, 32);
});

test('potions restore shield over the channel time', () => {
  const state = createGame({ seed: 26, botCount: 0 });
  state.pickups = [];
  const player = state.players[0];
  player.shield = 50;
  assert.equal(useHealingItem(state, player, 'potion'), true);
  assert.equal(player.healingItems.potion, 0);
  advance(state, 3.4);
  assert.equal(player.shield, 70);
  assert.equal(player.healing, null);
  assert.equal(state.status, 'playing');
});

test('legacy buildWall keeps buildMaterials synchronized', () => {
  const state = createGame({ seed: 27, botCount: 0 });
  state.resources = [];
  state.pickups = [];
  const player = state.players[0];
  player.materials.wood = 30;
  player.buildMaterials = 5;
  const wall = buildWall(state, player, 0);
  assert.ok(wall);
  assert.equal(player.buildMaterials, 0);
  assert.equal(player.materials.wood, 0);
});

test('pickaxe harvesting awards the resource material', () => {
  const state = createGame({ seed: 23, botCount: 0 });
  const player = state.players[0];
  const resource = state.resources[0];
  state.resources = [resource];
  resource.x = player.x + 40;
  resource.y = player.y;
  resource.health = 10;
  equipWeapon(player, 'pickaxe');
  const before = player.materials[resource.type];
  fireWeapon(state, player, 0);
  assert.equal(state.resources.length, 0);
  assert.equal(player.materials[resource.type], before + resource.amount);
});

test('wall, ramp and floor use their material and collision rules', () => {
  const state = createGame({ seed: 24, botCount: 0 });
  const player = state.players[0];
  state.resources = [];
  player.materials = { wood: 30, stone: 30, steel: 30 };
  const wall = buildStructure(state, player, 0, 'wall', 'wood');
  assert.equal(wall.kind, 'wall');
  assert.equal(wall.blocksMovement, true);
  assert.equal(player.materials.wood, 20);
  state.walls = [];
  player.x = 500; player.y = 500;
  const ramp = buildStructure(state, player, 0, 'ramp', 'stone');
  assert.equal(ramp.kind, 'ramp');
  assert.equal(ramp.blocksMovement, false);
  assert.equal(player.materials.stone, 20);
  state.walls = [];
  player.x = 600; player.y = 600;
  const floor = buildStructure(state, player, 0, 'floor', 'steel');
  assert.equal(floor.kind, 'floor');
  assert.equal(floor.blocksBullets, false);
  assert.equal(player.materials.steel, 20);
});
