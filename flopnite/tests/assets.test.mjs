import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AUDIO_FILES, CHARACTER_DEFINITIONS, loadGameAssets } from '../js/assets.js';

const poses = ['stand', 'hold', 'gun', 'machine', 'reload', 'silencer'];

function assetUrl(path) {
  return new URL(`../${path}`, import.meta.url);
}

function assertAsset(path) {
  const url = assetUrl(path);
  assert.ok(existsSync(url), `Missing asset: ${path}`);
  assert.ok(statSync(url).size > 0, `Empty asset: ${path}`);
}

test('every character pose used by the renderer is bundled', () => {
  for (const definition of Object.values(CHARACTER_DEFINITIONS)) {
    for (const pose of poses) {
      assertAsset(`assets/kenney/topdown-shooter/${definition.directory}/${definition.prefix}_${pose}.png`);
    }
  }
});

test('weapons, three map themes, effects and item icons are bundled', () => {
  [
    'assets/kenney/topdown-shooter/weapon_gun.png',
    'assets/kenney/topdown-shooter/weapon_machine.png',
    'assets/kenney/topdown-shooter/weapon_silencer.png',
    'assets/kenney/topdown-shooter/Tiles/tile_01.png',
    'assets/kenney/desert-shooter/Tiles/Tiles/tile_0000.png',
    'assets/kenney/tiny-dungeon/tiles/tile_0000.png',
    'assets/kenney/explosion-pack/Regular explosion/regularExplosion00.png',
    'assets/kenney/explosion-pack/Regular explosion/regularExplosion08.png',
    'assets/kenney/shooting-gallery/Objects/shot_yellow_large.png',
    'assets/kenney/shooting-gallery/HUD/crosshair_white_large.png',
    'assets/items/health.png',
    'assets/items/shield.png',
    'assets/items/materials.png',
    'assets/items/rifle.png',
    'assets/items/shotgun.png',
  ].forEach(assertAsset);
});

test('local music and gameplay sound effects are bundled', () => {
  [
    'battle-loop.ogg', 'menu-loop.ogg', 'alt-loop.ogg', 'victory.ogg', 'defeat.ogg',
    'laser1.ogg', 'laser2.ogg', 'laser3.ogg', 'explosion.ogg', 'hit.ogg',
    'build.ogg', 'footstep.ogg', 'pickup.ogg', 'click.ogg', 'confirm.ogg',
  ].forEach((file) => assertAsset(`assets/audio/${file}`));
  Object.values(AUDIO_FILES).forEach((file) => assertAsset(`assets/audio/${file}`));
});

test('the complete runtime asset manifest resolves to real local files', async () => {
  const OriginalImage = globalThis.Image;
  globalThis.Image = class {
    set src(value) {
      const path = fileURLToPath(new URL(value));
      queueMicrotask(() => {
        if (existsSync(path) && statSync(path).size > 0) this.onload?.();
        else this.onerror?.();
      });
    }
  };
  try {
    const { missing } = await loadGameAssets();
    assert.deepEqual(missing, [], `Missing runtime assets: ${missing.join(', ')}`);
  } finally {
    globalThis.Image = OriginalImage;
  }
});
