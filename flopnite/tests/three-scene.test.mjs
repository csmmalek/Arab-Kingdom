import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import * as THREE from '../js/vendor/three.module.min.js';
import {
  characterModel,
  effectModel,
  pickupModel,
  resourceModel,
  wallModel,
  ThreeScene,
} from '../js/three-scene.js';

function assertBundled(path) {
  const url = new URL(`../${path}`, import.meta.url);
  assert.ok(existsSync(url), `Missing Three.js file: ${path}`);
  assert.ok(statSync(url).size > 0, `Empty Three.js file: ${path}`);
}

function dispose(model) {
  model.traverse((child) => {
    child.geometry?.dispose();
    if (child.material) {
      for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
        material.dispose();
      }
    }
  });
}

test('Three.js runtime and license are bundled locally', () => {
  [
    'js/vendor/three.module.min.js',
    'js/vendor/three.core.min.js',
    'js/vendor/THREE-LICENSE.txt',
  ].forEach(assertBundled);
  const license = readFileSync(new URL('../js/vendor/THREE-LICENSE.txt', import.meta.url), 'utf8');
  assert.match(license, /MIT License/);
  assert.match(license, /three\.js authors/i);
});

test('geometric characters expose every weapon without external models', () => {
  const model = characterModel({ color: '#f8fafc', isPlayer: true, weapon: 'rifle' });
  try {
    assert.ok(model instanceof THREE.Group);
    assert.ok(model.userData.body.geometry instanceof THREE.CylinderGeometry);
    assert.ok(model.userData.head.geometry instanceof THREE.SphereGeometry);
    assert.deepEqual(Object.keys(model.userData.weapons).sort(), ['pickaxe', 'pistol', 'rifle', 'shotgun']);
    assert.equal(model.userData.weapons.rifle.visible, true);
    assert.equal(model.userData.weapons.pistol.visible, false);
  } finally {
    dispose(model);
  }
});

test('resources, pickups, structures and effects have distinct geometry', () => {
  for (const type of ['wood', 'stone', 'steel']) {
    const model = resourceModel({ type });
    try { assert.ok(model.geometry); } finally { dispose(model); }
  }
  const pickup = pickupModel({ type: 'health' });
  const wall = wallModel({ kind: 'wall', material: 'wood' });
  const ramp = wallModel({ kind: 'ramp', material: 'stone' });
  const floor = wallModel({ kind: 'floor', material: 'steel' });
  const shot = effectModel({ type: 'shot' });
  const build = effectModel({ type: 'build' });
  const heal = effectModel({ type: 'heal' });
  const death = effectModel({ type: 'death' });
  const destroyed = effectModel({ type: 'structureDestroyed' });
  try {
    assert.ok(pickup.geometry instanceof THREE.OctahedronGeometry);
    assert.equal(wall.userData.baseY, 35);
    assert.equal(ramp.userData.baseY, 10);
    assert.equal(floor.userData.baseY, 2);
    assert.ok(shot.geometry instanceof THREE.OctahedronGeometry);
    assert.ok(build.geometry instanceof THREE.RingGeometry);
    assert.ok(heal.geometry instanceof THREE.RingGeometry);
    assert.ok(death.geometry instanceof THREE.SphereGeometry);
    assert.ok(destroyed.geometry instanceof THREE.SphereGeometry);
  } finally {
    [pickup, wall, ramp, floor, shot, build, heal, death, destroyed].forEach(dispose);
  }
});

test('screen-to-world uses canvas-relative coordinates and the ground plane', () => {
  const scene = Object.create(ThreeScene.prototype);
  scene.canvas = { getBoundingClientRect: () => ({ width: 400, height: 800 }) };
  scene.camera = new THREE.PerspectiveCamera(45, 0.5, 1, 5000);
  scene.camera.position.set(1120, 460, 1120);
  scene.camera.lookAt(800, 0, 800);
  scene.pointer = new THREE.Vector2();
  scene.raycaster = new THREE.Raycaster();
  scene.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  const center = scene.screenToWorld(200, 400);
  assert.ok(Math.abs(center.x - 800) < 0.001, `center x: ${center.x}`);
  assert.ok(Math.abs(center.y - 800) < 0.001, `center y: ${center.y}`);
  const edge = scene.screenToWorld(0, 400);
  assert.ok(Number.isFinite(edge.x) && Number.isFinite(edge.y));
  assert.ok(Math.abs(edge.x - center.x) > 1 || Math.abs(edge.y - center.y) > 1);
});
