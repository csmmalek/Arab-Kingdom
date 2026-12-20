import * as THREE from './vendor/three.module.min.js';
import { MATERIALS, WORLD_SIZE } from './core.js';

const THEME_COLORS = {
  city: '#17223a',
  desert: '#b98b52',
  dungeon: '#171522',
};
const PICKUP_COLORS = {
  health: '#fb7185', shield: '#67e8f9', ammo: '#fbbf24', rifle: '#60a5fa',
  shotgun: '#f472b6', materials: '#a78bfa', bandage: '#fb7185', potion: '#67e8f9',
  wood: '#b7791f', stone: '#94a3b8', steel: '#cbd5e1',
};
const EFFECT_COLORS = {
  shot: '#fde68a', melee: '#67e8f9', hit: '#fbbf24', resource: '#fbbf24',
  resourceHit: '#fbbf24', wallHit: '#fbbf24', pickup: '#34d399',
  heal: '#fb7185', healComplete: '#67e8f9', reload: '#fbbf24',
  reloadComplete: '#34d399', jump: '#a78bfa', build: '#67e8f9',
  death: '#fb923c', structureDestroyed: '#fb923c',
};
const GROUND_EFFECTS = new Set(['build', 'pickup', 'heal', 'healComplete', 'reload', 'reloadComplete', 'jump']);

function standardMaterial(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.08,
    ...options,
  });
}

function basicMaterial(color, options = {}) {
  return new THREE.MeshBasicMaterial({ color, ...options });
}

function disposeObject(object) {
  const geometries = new Set();
  const materials = new Set();
  object.traverse((child) => {
    if (child.geometry) geometries.add(child.geometry);
    if (child.material) {
      for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
        materials.add(material);
      }
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}

export function weaponModel(name) {
  const group = new THREE.Group();
  const metal = standardMaterial('#334155', { metalness: 0.45, roughness: 0.35 });
  const accent = standardMaterial(name === 'pickaxe' ? '#fbbf24' : '#67e8f9');
  if (name === 'pickaxe') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 38, 8), standardMaterial('#92400e'));
    handle.rotation.z = Math.PI / 2;
    handle.position.set(25, 35, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(13, 9, 9), accent);
    head.position.set(44, 35, 0);
    group.add(handle, head);
  } else {
    const length = name === 'rifle' ? 43 : name === 'shotgun' ? 37 : 25;
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(length, name === 'shotgun' ? 9 : 7, 7), metal);
    barrel.position.set(20 + length / 2, 35, 0);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 5), accent);
    sight.position.set(25 + length / 2, 41, 0);
    group.add(barrel, sight);
  }
  return group;
}

export function characterModel(player) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(17, 22, 42, 12),
    standardMaterial(player.color || '#f8fafc'),
  );
  body.position.y = 25;
  const head = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 12), standardMaterial('#f2c9a0'));
  head.position.y = 59;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(23, 27, 32),
    basicMaterial(player.isPlayer ? '#fbbf24' : player.color || '#f8fafc', {
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 2;
  const weapons = {};
  for (const name of ['pistol', 'rifle', 'shotgun', 'pickaxe']) {
    const model = weaponModel(name);
    model.visible = player.weapon === name;
    weapons[name] = model;
    group.add(model);
  }
  group.add(body, head, ring);
  group.userData = { body, head, ring, weapons };
  return group;
}

export function resourceModel(resource) {
  let geometry;
  if (resource.type === 'wood') geometry = new THREE.CylinderGeometry(18, 23, 38, 8);
  else if (resource.type === 'steel') geometry = new THREE.BoxGeometry(35, 35, 35);
  else geometry = new THREE.DodecahedronGeometry(23, 0);
  const mesh = new THREE.Mesh(geometry, standardMaterial(MATERIALS[resource.type]?.color || '#94a3b8'));
  mesh.position.y = 22;
  return mesh;
}

export function pickupModel(pickup) {
  const color = PICKUP_COLORS[pickup.type] || '#fbbf24';
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(15, 0),
    standardMaterial(color, { emissive: color, emissiveIntensity: 0.28, roughness: 0.35 }),
  );
  mesh.position.y = 28;
  return mesh;
}

export function wallModel(wall) {
  const geometry = wall.kind === 'floor'
    ? new THREE.BoxGeometry(68, 4, 68)
    : wall.kind === 'ramp'
      ? new THREE.BoxGeometry(58, 12, 50)
      : new THREE.BoxGeometry(58, 70, 20);
  const mesh = new THREE.Mesh(
    geometry,
    standardMaterial(MATERIALS[wall.material]?.color || '#b7791f', { transparent: true }),
  );
  mesh.userData.baseY = wall.kind === 'floor' ? 2 : wall.kind === 'ramp' ? 10 : 35;
  mesh.position.y = mesh.userData.baseY;
  return mesh;
}

export function effectModel(effect) {
  const color = EFFECT_COLORS[effect.type] || '#fbbf24';
  if (effect.type === 'death' || effect.type === 'structureDestroyed') {
    return new THREE.Mesh(
      new THREE.SphereGeometry(1, 12, 8),
      basicMaterial(color, { wireframe: true, transparent: true, depthWrite: false }),
    );
  }
  if (GROUND_EFFECTS.has(effect.type)) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(12, 16, 32),
      basicMaterial(color, { transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    return ring;
  }
  return new THREE.Mesh(
    new THREE.OctahedronGeometry(effect.type === 'shot' ? 5 : 7, 0),
    basicMaterial(color, { transparent: true, depthWrite: false }),
  );
}

export class ThreeScene {
  constructor(canvas) {
    if (!canvas) throw new Error('A canvas is required for Three.js');
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(THEME_COLORS.city);
    this.camera = new THREE.PerspectiveCamera(45, 1, 1, 5000);
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.maps = {
      players: new Map(), resources: new Map(), pickups: new Map(),
      walls: new Map(), bullets: new Map(), effects: new Map(),
    };
    this.theme = null;
    this.ground = null;
    this.grid = null;
    this.storm = null;
    this.addLights();
    this.setTheme('city');
    this.resize(1, 1, 1);
  }

  addLights() {
    const hemisphere = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 2.1);
    const sunlight = new THREE.DirectionalLight(0xfff7ed, 2.4);
    sunlight.position.set(-300, 650, 250);
    this.scene.add(hemisphere, sunlight);
  }

  setTheme(theme) {
    const nextTheme = THEME_COLORS[theme] ? theme : 'city';
    if (this.theme === nextTheme && this.ground) return;
    this.theme = nextTheme;
    const color = THEME_COLORS[nextTheme];
    this.scene.background.set(color);
    if (this.scene.fog) this.scene.fog.color.set(color);
    if (!this.ground) {
      this.ground = new THREE.Mesh(
        new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
        standardMaterial(color, { roughness: 1, metalness: 0 }),
      );
      this.ground.rotation.x = -Math.PI / 2;
      this.ground.position.set(WORLD_SIZE / 2, 0, WORLD_SIZE / 2);
      this.scene.add(this.ground);
      this.grid = new THREE.GridHelper(WORLD_SIZE, 40, 0x67e8f9, 0x475569);
      this.grid.position.set(WORLD_SIZE / 2, 2, WORLD_SIZE / 2);
      this.grid.material.transparent = true;
      this.grid.material.opacity = 0.2;
      this.scene.add(this.grid);
      this.scene.fog = new THREE.Fog(color, 900, 2400);
      this.storm = new THREE.Mesh(
        new THREE.RingGeometry(0.96, 1, 96),
        basicMaterial('#a78bfa', {
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      this.storm.rotation.x = -Math.PI / 2;
      this.storm.position.set(WORLD_SIZE / 2, 4, WORLD_SIZE / 2);
      this.storm.renderOrder = 3;
      this.scene.add(this.storm);
    } else {
      this.ground.material.color.set(color);
    }
  }

  resize(width, height, dpr = 1) {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.renderer.setPixelRatio(Math.min(2, Math.max(1, dpr || 1)));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  reset() {
    for (const [name, map] of Object.entries(this.maps)) {
      for (const object of map.values()) {
        this.scene.remove(object);
        disposeObject(object);
      }
      map.clear();
      if (name === 'effects') continue;
    }
    this.theme = null;
    this.setTheme('city');
  }

  syncMap(name, items, create, update) {
    const map = this.maps[name];
    const seen = new Set();
    for (const item of items) {
      seen.add(item.id);
      let object = map.get(item.id);
      if (!object) {
        object = create(item);
        map.set(item.id, object);
        this.scene.add(object);
      }
      update(object, item);
      object.visible = item.alive !== false;
    }
    for (const [id, object] of map) {
      if (seen.has(id)) continue;
      this.scene.remove(object);
      disposeObject(object);
      map.delete(id);
    }
  }

  syncEffects(effects, now) {
    const active = new Set(effects);
    for (const [effect, object] of this.maps.effects) {
      if (active.has(effect) && now - effect.started <= effect.duration) continue;
      this.scene.remove(object);
      disposeObject(object);
      this.maps.effects.delete(effect);
    }
    for (const effect of effects) {
      let object = this.maps.effects.get(effect);
      if (!object) {
        object = effectModel(effect);
        this.maps.effects.set(effect, object);
        this.scene.add(object);
      }
      const progress = Math.max(0, Math.min(1, (now - effect.started) / effect.duration));
      const angle = effect.angle || 0;
      const offset = effect.type === 'shot' ? 42 : effect.type === 'melee' ? 38 : 0;
      object.position.set(
        effect.x + Math.cos(angle) * offset,
        GROUND_EFFECTS.has(effect.type) ? 4 : 30,
        effect.y + Math.sin(angle) * offset,
      );
      const scale = effect.type === 'death' || effect.type === 'structureDestroyed'
        ? 8 + progress * 75
        : effect.type === 'shot' ? 1 + progress * 2 : 1 + progress * 4;
      object.scale.setScalar(scale);
      object.rotation.y = now * 3 + effect.x;
      object.traverse((child) => {
        const materials = Array.isArray(child.material) ? child.material : child.material ? [child.material] : [];
        materials.forEach((material) => { material.opacity = 1 - progress; });
      });
      object.visible = progress < 1;
    }
  }

  render(game, view, effects = []) {
    if (!game) return;
    const now = performance.now() / 1000;
    this.setTheme(game.mapTheme || 'city');
    this.syncMap('players', game.players, characterModel, (object, player) => {
      const jump = player.jumpTimer > 0 ? Math.sin((player.jumpTimer / 0.45) * Math.PI) * 12 : 0;
      object.position.set(player.x, jump, player.y);
      object.rotation.y = -player.angle;
      const { body, ring, weapons } = object.userData;
      body.material.color.set(player.color || '#f8fafc');
      body.material.emissive.set(player.hitFlash > 0 ? '#ffffff' : '#000000');
      body.material.emissiveIntensity = player.hitFlash > 0 ? 0.7 : 0;
      ring.material.color.set(player.isPlayer ? '#fbbf24' : player.color || '#f8fafc');
      for (const [name, model] of Object.entries(weapons)) {
        model.visible = !player.reloading && !player.healing && player.weapon === name;
      }
    });
    this.syncMap('resources', game.resources, resourceModel, (object, resource) => {
      object.position.set(resource.x, 22, resource.y);
      object.rotation.y = now * 0.35 + resource.id;
      const ratio = Math.max(0.35, resource.health / resource.maxHealth);
      object.scale.setScalar(ratio);
    });
    this.syncMap('pickups', game.pickups, pickupModel, (object, pickup) => {
      object.position.set(pickup.x, 28 + Math.sin(now * 4 + pickup.id) * 5, pickup.y);
      object.rotation.y = now * 2 + pickup.id;
    });
    this.syncMap('walls', game.walls, wallModel, (object, wall) => {
      const ratio = Math.max(0.15, wall.health / wall.maxHealth);
      object.position.set(wall.x, object.userData.baseY, wall.y);
      object.rotation.set(wall.kind === 'ramp' ? 0.35 : 0, -wall.angle, 0);
      object.scale.y = ratio;
      object.material.opacity = 0.35 + ratio * 0.65;
    });
    this.syncMap('bullets', game.bullets, (bullet) => new THREE.Mesh(
      new THREE.SphereGeometry(4, 8, 6),
      basicMaterial(bullet.color),
    ), (object, bullet) => {
      object.position.set(bullet.x, 26, bullet.y);
      object.rotation.y = -Math.atan2(bullet.vy, bullet.vx);
      object.scale.set(2.2, 1, 1);
    });
    this.syncEffects(effects, now);

    const storm = game.storm;
    this.storm.position.set(storm.x, 4, storm.y);
    this.storm.scale.set(storm.radius, storm.radius, storm.radius);
    const player = game.players[0];
    const target = player?.alive ? player : { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
    // Portrait phones need a wider horizontal field of view than desktop.
    // Moving the camera back preserves the same aiming plane while showing
    // more of the arena instead of cropping the play space on narrow screens.
    const distanceScale = Math.max(1, Math.min(1.75, 0.75 / (this.camera.aspect || 1)));
    const offset = 320 * distanceScale;
    this.camera.position.set(target.x + offset, 460 * distanceScale, target.y + offset);
    this.camera.lookAt(target.x, 0, target.y);
    this.camera.updateMatrixWorld();
    this.renderer.render(this.scene, this.camera);
  }

  screenToWorld(x, y) {
    // Input coordinates are relative to the full-screen canvas, just like the
    // Canvas renderer uses them. Keeping this convention also makes touch aim
    // consistent when the browser is zoomed or the safe areas change.
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
    this.pointer.set(
      (x / rect.width) * 2 - 1,
      -(y / rect.height) * 2 + 1,
    );
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const point = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, point)) return { x: point.x, y: point.z };
    return { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
  }
}
