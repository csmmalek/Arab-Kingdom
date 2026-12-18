export const WORLD_SIZE = 1600;
export const MAX_PLAYERS = 12;

// Gameplay values follow the v1 Unreal source where practical: rifle/shotgun
// fire and reload timings, pickaxe swings, building costs and healing amounts.
export const WEAPONS = Object.freeze({
  pistol: { name: 'مسدس', damage: 18, speed: 660, cooldown: 0.28, spread: 0.035, life: 1.15, color: '#ffd166', magazine: Number.POSITIVE_INFINITY, reload: 0, pose: 'gun', item: 'pistol' },
  rifle: { name: 'بندقية هجومية', damage: 12, speed: 790, cooldown: 0.233, spread: 0.065, life: 1.05, color: '#67e8f9', magazine: 30, reload: 2.167, pose: 'machine', item: 'rifle' },
  shotgun: { name: 'شوزن', damage: 9, speed: 700, cooldown: 1.3, spread: 0.24, life: 0.72, pellets: 5, color: '#fb7185', magazine: 5, reload: 4.3, pose: 'silencer', item: 'shotgun' },
  pickaxe: { name: 'فأس', damage: 35, cooldown: 0.403, range: 68, color: '#fbbf24', magazine: Number.POSITIVE_INFINITY, reload: 0, melee: true, pose: 'hold', item: 'pickaxe' },
});

export const MATERIALS = Object.freeze({
  wood: { name: 'خشب', health: 100, color: '#b7791f' },
  stone: { name: 'حجر', health: 160, color: '#94a3b8' },
  steel: { name: 'حديد', health: 220, color: '#cbd5e1' },
});

const COLORS = ['#f8fafc', '#fbbf24', '#f472b6', '#a78bfa', '#34d399', '#fb923c', '#60a5fa', '#f87171', '#c084fc', '#2dd4bf', '#facc15', '#94a3b8'];
const BOT_NAMES = ['Shadow', 'King', 'Viper', 'Nova', 'Rex', 'Luna', 'Tank', 'Ghost', 'Echo', 'Blade', 'Miko'];
const PICKUP_TYPES = ['health', 'shield', 'ammo', 'rifle', 'shotgun', 'materials', 'bandage', 'potion'];
const WEAPON_NAMES = ['pistol', 'rifle', 'shotgun', 'pickaxe'];

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function mulberry32(seed) {
  let value = seed >>> 0;
  return function random() {
    value += 0x6D2B79F5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function emit(state, type, data = {}) {
  state.events.push({ id: state.nextEventId++, type, at: state.time, ...data });
  if (state.events.length > 120) state.events.splice(0, state.events.length - 120);
}

function freshWeaponInventory() {
  return {
    pistol: Number.POSITIVE_INFINITY,
    rifle: 0,
    shotgun: 0,
    pickaxe: Number.POSITIVE_INFINITY,
  };
}

function makePlayer(id, name, x, y, isPlayer, color) {
  const player = {
    id,
    name,
    x,
    y,
    radius: 18,
    health: 100,
    shield: 0,
    angle: 0,
    color,
    isPlayer,
    alive: true,
    kills: 0,
    weapon: 'pistol',
    ammo: Number.POSITIVE_INFINITY,
    reserveAmmo: Number.POSITIVE_INFINITY,
    ownedWeapons: ['pistol', 'pickaxe'],
    weaponAmmo: freshWeaponInventory(),
    reserveByWeapon: freshWeaponInventory(),
    fireCooldown: 0,
    hitFlash: 0,
    reloading: false,
    reloadTimer: 0,
    reloadTotal: 0,
    healingItems: { bandage: isPlayer ? 1 : 0, potion: isPlayer ? 1 : 0 },
    healing: null,
    materials: { wood: 30, stone: 0, steel: 0 },
    buildMaterials: 30,
    moving: false,
    animationTime: 0,
    jumpTimer: 0,
    jumpCooldown: 0,
    deathTime: null,
  };
  player.reserveByWeapon.pistol = Number.POSITIVE_INFINITY;
  player.reserveByWeapon.pickaxe = Number.POSITIVE_INFINITY;
  return player;
}

function rememberWeapon(player) {
  if (!player.weaponAmmo) player.weaponAmmo = freshWeaponInventory();
  if (!player.reserveByWeapon) player.reserveByWeapon = freshWeaponInventory();
  player.weaponAmmo[player.weapon] = player.ammo;
  player.reserveByWeapon[player.weapon] = player.reserveAmmo;
}

export function equipWeapon(player, name) {
  if (!player?.alive || !WEAPONS[name] || !player.ownedWeapons.includes(name)) return false;
  if (player.weapon === name) return true;
  rememberWeapon(player);
  player.weapon = name;
  player.ammo = player.weaponAmmo[name] ?? WEAPONS[name].magazine;
  player.reserveAmmo = player.reserveByWeapon[name] ?? (Number.isFinite(WEAPONS[name].magazine) ? 0 : Number.POSITIVE_INFINITY);
  player.reloading = false;
  player.reloadTimer = 0;
  player.reloadTotal = 0;
  return true;
}

export function giveWeapon(player, name, magazine = WEAPONS[name]?.magazine ?? 0, reserve = 0) {
  if (!player || !WEAPONS[name] || name === 'pickaxe') return false;
  if (!player.ownedWeapons.includes(name)) player.ownedWeapons.push(name);
  player.weaponAmmo[name] = magazine;
  player.reserveByWeapon[name] = reserve;
  if (player.weapon === name) {
    player.ammo = magazine;
    player.reserveAmmo = reserve;
  }
  return true;
}

function createResources(state) {
  const resources = [];
  const types = ['wood', 'stone', 'steel'];
  for (let index = 0; index < 24; index += 1) {
    let x = 0;
    let y = 0;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const angle = state.random() * Math.PI * 2;
      const radius = 170 + state.random() * 590;
      x = clamp(800 + Math.cos(angle) * radius, 60, WORLD_SIZE - 60);
      y = clamp(800 + Math.sin(angle) * radius, 60, WORLD_SIZE - 60);
      if (Math.hypot(x - 800, y - 800) > 125 && resources.every((resource) => Math.hypot(resource.x - x, resource.y - y) > 72)) break;
    }
    const type = types[index % types.length];
    const health = MATERIALS[type].health;
    resources.push({
      id: state.nextId++,
      type,
      x,
      y,
      radius: type === 'wood' ? 19 : 22,
      health,
      maxHealth: health,
      amount: type === 'steel' ? 12 : 20,
    });
  }
  return resources;
}

export function createGame(options = {}) {
  const seed = options.seed ?? 424242;
  const random = mulberry32(seed);
  const botCount = clamp(Math.floor(options.botCount ?? 11), 0, MAX_PLAYERS - 1);
  const state = {
    width: WORLD_SIZE,
    height: WORLD_SIZE,
    time: 0,
    status: 'playing',
    placement: null,
    score: 0,
    kills: 0,
    players: [],
    bullets: [],
    walls: [],
    resources: [],
    pickups: [],
    particles: [],
    messages: [],
    events: [],
    nextId: 100,
    nextEventId: 1,
    spawnTimer: 5,
    random,
    storm: {
      x: WORLD_SIZE / 2,
      y: WORLD_SIZE / 2,
      radius: 1080,
      fromRadius: 1080,
      toRadius: 1080,
      shrinkStart: null,
      nextShrink: 20,
      phase: 0,
      damage: 1,
    },
  };
  state.resources = createResources(state);

  const player = makePlayer(1, String(options.playerName || 'Player').slice(0, 24), 800, 800, true, COLORS[0]);
  player.shield = 50;
  state.players.push(player);

  for (let index = 0; index < botCount; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 260 + random() * 430;
    const x = clamp(800 + Math.cos(angle) * radius, 70, WORLD_SIZE - 70);
    const y = clamp(800 + Math.sin(angle) * radius, 70, WORLD_SIZE - 70);
    const bot = makePlayer(index + 2, BOT_NAMES[index % BOT_NAMES.length], x, y, false, COLORS[(index + 1) % COLORS.length]);
    bot.health = 120;
    bot.shield = 25;
    bot.buildMaterials = 0;
    bot.materials = { wood: 0, stone: 0, steel: 0 };
    bot.healingItems = { bandage: index % 3 === 0 ? 1 : 0, potion: index % 4 === 0 ? 1 : 0 };
    if (index % 4 === 0 || index % 7 === 0) {
      const weapon = index % 7 === 0 ? 'shotgun' : 'rifle';
      giveWeapon(bot, weapon, WEAPONS[weapon].magazine, weapon === 'rifle' ? 90 : 25);
      equipWeapon(bot, weapon);
    }
    state.players.push(bot);
  }

  for (let index = 0; index < 4; index += 1) {
    spawnPickup(state, PICKUP_TYPES[index % PICKUP_TYPES.length]);
  }
  return state;
}

export function getAlivePlayers(state) {
  return state.players.filter((player) => player.alive);
}

export function getPlayer(state, id) {
  return state.players.find((player) => player.id === id);
}

export function getNearestEnemy(state, player) {
  let nearest = null;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of state.players) {
    if (!candidate.alive || candidate.id === player.id) continue;
    const currentDistance = distance(player, candidate);
    if (currentDistance < nearestDistance) {
      nearest = candidate;
      nearestDistance = currentDistance;
    }
  }
  return nearest;
}

export function spawnPickup(state, type, x, y) {
  const storm = state.storm;
  const angle = state.random() * Math.PI * 2;
  const radius = state.random() * Math.max(80, storm.radius * 0.78);
  const pickupX = x ?? clamp(storm.x + Math.cos(angle) * radius, 55, WORLD_SIZE - 55);
  const pickupY = y ?? clamp(storm.y + Math.sin(angle) * radius, 55, WORLD_SIZE - 55);
  const pickup = {
    id: state.nextId++,
    type: type || PICKUP_TYPES[Math.floor(state.random() * PICKUP_TYPES.length)],
    x: pickupX,
    y: pickupY,
    radius: 17,
    bornAt: state.time,
  };
  state.pickups.push(pickup);
  return pickup;
}

function dropPickup(state, player) {
  const type = PICKUP_TYPES[Math.floor(state.random() * PICKUP_TYPES.length)];
  spawnPickup(state, type, player.x, player.y);
}

export function damagePlayer(state, target, amount, source = null) {
  if (!target?.alive || amount <= 0) return false;
  let remaining = amount;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, remaining);
    target.shield -= absorbed;
    remaining -= absorbed;
  }
  target.health = Math.max(0, target.health - remaining);
  target.hitFlash = 0.16;
  emit(state, 'hit', { playerId: target.id, sourceId: source?.id ?? null, x: target.x, y: target.y });

  if (target.health > 0) return true;
  target.alive = false;
  target.deathTime = state.time;
  target.moving = false;
  target.reloading = false;
  target.healing = null;
  if (source?.alive) {
    source.kills += 1;
    if (source.isPlayer) state.kills = source.kills;
  }
  dropPickup(state, target);
  emit(state, 'death', { playerId: target.id, sourceId: source?.id ?? null, x: target.x, y: target.y });
  state.messages.push({ text: `${target.name} خرج من الساحة`, at: state.time });
  state.messages = state.messages.slice(-5);

  const alive = getAlivePlayers(state);
  if (target.isPlayer && state.status === 'playing') {
    state.status = 'lost';
    state.placement = alive.length + 1;
  } else if (alive.length === 1 && alive[0].isPlayer && state.status === 'playing') {
    state.status = 'won';
    state.placement = 1;
  }
  updateScore(state);
  return true;
}

export function damageResource(state, resource, amount, source = null) {
  if (!resource || resource.health <= 0 || amount <= 0) return false;
  resource.health = Math.max(0, resource.health - amount);
  emit(state, 'resourceHit', { resourceId: resource.id, x: resource.x, y: resource.y });
  if (resource.health > 0) return true;
  const index = state.resources.indexOf(resource);
  if (index >= 0) state.resources.splice(index, 1);
  if (source?.alive) {
    source.materials[resource.type] += resource.amount;
    if (resource.type === 'wood') source.buildMaterials = source.materials.wood;
  }
  emit(state, 'resourceDestroyed', { resourceId: resource.id, material: resource.type, x: resource.x, y: resource.y, sourceId: source?.id ?? null });
  return true;
}

export function startReload(state, player) {
  if (!player?.alive || player.reloading || player.healing) return false;
  const weapon = WEAPONS[player.weapon];
  if (!weapon || weapon.melee || !Number.isFinite(weapon.magazine)) return false;
  rememberWeapon(player);
  if (player.ammo >= weapon.magazine || player.reserveAmmo <= 0) return false;
  player.reloading = true;
  player.reloadTimer = weapon.reload;
  player.reloadTotal = weapon.reload;
  emit(state, 'reload', { playerId: player.id, weapon: player.weapon });
  return true;
}

function swingPickaxe(state, player) {
  const weapon = WEAPONS.pickaxe;
  player.fireCooldown = weapon.cooldown;
  emit(state, 'melee', { playerId: player.id, x: player.x, y: player.y, angle: player.angle });
  let best = null;
  let bestDistance = weapon.range + player.radius;
  for (const target of state.players) {
    if (!target.alive || target.id === player.id) continue;
    const current = distance(player, target);
    if (current < bestDistance) { best = target; bestDistance = current; }
  }
  if (best) damagePlayer(state, best, weapon.damage, player);
  let resource = null;
  let resourceDistance = weapon.range + 24;
  for (const candidate of state.resources) {
    const current = distance(player, candidate);
    if (current < resourceDistance) { resource = candidate; resourceDistance = current; }
  }
  if (resource) damageResource(state, resource, weapon.damage, player);
  return [];
}

export function fireWeapon(state, player, angle) {
  if (!player?.alive || state.status !== 'playing' || player.reloading || player.healing) return [];
  if (player.fireCooldown > 0) return [];
  rememberWeapon(player);
  if (player.weapon === 'pickaxe') return swingPickaxe(state, player);
  let weaponName = player.weapon;
  let weapon = WEAPONS[weaponName] || WEAPONS.pistol;
  if (Number.isFinite(weapon.magazine) && player.ammo <= 0) {
    if (player.reserveAmmo > 0) {
      startReload(state, player);
      return [];
    }
    if (weaponName !== 'pistol' && player.ownedWeapons.includes('pistol')) {
      equipWeapon(player, 'pistol');
      return fireWeapon(state, player, angle);
    }
    return [];
  }
  player.fireCooldown = weapon.cooldown;
  if (Number.isFinite(player.ammo)) player.ammo = Math.max(0, player.ammo - 1);
  rememberWeapon(player);
  const pellets = weapon.pellets || 1;
  const created = [];
  for (let index = 0; index < pellets; index += 1) {
    const shotAngle = angle + (state.random() - 0.5) * weapon.spread;
    const bullet = {
      id: state.nextId++,
      ownerId: player.id,
      weapon: weaponName,
      x: player.x + Math.cos(angle) * 30,
      y: player.y + Math.sin(angle) * 30,
      vx: Math.cos(shotAngle) * weapon.speed,
      vy: Math.sin(shotAngle) * weapon.speed,
      radius: 3,
      damage: player.isPlayer ? weapon.damage : weapon.damage * 0.35,
      life: weapon.life,
      color: weapon.color,
    };
    state.bullets.push(bullet);
    created.push(bullet);
  }
  emit(state, 'shot', { playerId: player.id, weapon: weaponName, x: player.x, y: player.y, angle });
  return created;
}

function createStructure(state, player, angle, kind, material, cost, legacy = false) {
  if (!player?.alive || state.status !== 'playing' || !MATERIALS[material]) return null;
  const available = legacy && material === 'wood'
    ? (player.buildMaterials ?? player.materials?.wood ?? 0)
    : (player.materials?.[material] ?? 0);
  if (available < cost) return null;
  if (!['wall', 'ramp', 'floor'].includes(kind)) return null;
  const x = clamp(player.x + Math.cos(angle) * 64, 40, WORLD_SIZE - 40);
  const y = clamp(player.y + Math.sin(angle) * 64, 40, WORLD_SIZE - 40);
  const radius = kind === 'floor' ? 34 : 29;
  if (state.players.some((other) => other.alive && Math.hypot(other.x - x, other.y - y) < radius + other.radius + 5)) return null;
  if (state.walls.some((wall) => Math.hypot(wall.x - x, wall.y - y) < 58)) return null;
  if (state.resources.some((resource) => Math.hypot(resource.x - x, resource.y - y) < radius + resource.radius)) return null;
  if (legacy && material === 'wood') {
    if (!player.materials) player.materials = { wood: 0, stone: 0, steel: 0 };
    player.buildMaterials = Math.max(0, (player.buildMaterials ?? player.materials.wood) - cost);
    player.materials.wood = player.buildMaterials;
  } else {
    player.materials[material] -= cost;
    player.buildMaterials = player.materials.wood;
  }
  const health = legacy ? 100 : MATERIALS[material].health;
  const wall = {
    id: state.nextId++,
    x,
    y,
    radius,
    health,
    maxHealth: health,
    ownerId: player.id,
    angle,
    kind,
    material,
    blocksMovement: kind === 'wall',
    blocksBullets: kind === 'wall',
  };
  state.walls.push(wall);
  emit(state, 'build', { playerId: player.id, structureId: wall.id, kind, material, x, y, angle });
  return wall;
}

export function buildStructure(state, player, angle, kind = 'wall', material = 'wood') {
  return createStructure(state, player, angle, kind, material, 10);
}

// Kept as a small compatibility API for the original solo prototype/tests.
export function buildWall(state, player, angle) {
  return createStructure(state, player, angle, 'wall', 'wood', 5, true);
}

function moveEntity(state, entity, moveX, moveY, dt, speed) {
  const length = Math.hypot(moveX, moveY);
  entity.moving = length > 0.001;
  if (entity.moving) entity.animationTime = (entity.animationTime || 0) + dt;
  if (entity.moving) {
    const normalizedX = moveX / Math.max(1, length);
    const normalizedY = moveY / Math.max(1, length);
    entity.x += normalizedX * speed * dt;
    entity.y += normalizedY * speed * dt;
  }
  entity.x = clamp(entity.x, entity.radius, WORLD_SIZE - entity.radius);
  entity.y = clamp(entity.y, entity.radius, WORLD_SIZE - entity.radius);

  for (const wall of state.walls) {
    if (!wall.blocksMovement) continue;
    const dx = entity.x - wall.x;
    const dy = entity.y - wall.y;
    const minDistance = entity.radius + wall.radius;
    const currentDistance = Math.hypot(dx, dy);
    if (currentDistance < minDistance) {
      const directionX = currentDistance > 0.001 ? dx / currentDistance : 1;
      const directionY = currentDistance > 0.001 ? dy / currentDistance : 0;
      entity.x = clamp(wall.x + directionX * minDistance, entity.radius, WORLD_SIZE - entity.radius);
      entity.y = clamp(wall.y + directionY * minDistance, entity.radius, WORLD_SIZE - entity.radius);
    }
  }
}

function updatePlayerTimers(state, player, dt) {
  player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  player.hitFlash = Math.max(0, player.hitFlash - dt);
  player.jumpTimer = Math.max(0, player.jumpTimer - dt);
  player.jumpCooldown = Math.max(0, player.jumpCooldown - dt);
  if (player.reloading) {
    player.reloadTimer -= dt;
    if (player.reloadTimer <= 0) {
      const weapon = WEAPONS[player.weapon];
      const needed = Math.max(0, weapon.magazine - player.ammo);
      const loaded = Math.min(needed, player.reserveAmmo);
      player.ammo += loaded;
      player.reserveAmmo -= loaded;
      player.reloading = false;
      player.reloadTimer = 0;
      player.reloadTotal = 0;
      rememberWeapon(player);
      emit(state, 'reloadComplete', { playerId: player.id, weapon: player.weapon });
    }
  }
  if (player.healing) {
    player.healing.timer -= dt;
    if (player.healing.timer <= 0) {
      const type = player.healing.type;
      if (type === 'bandage') player.health = Math.min(100, player.health + 15);
      else player.shield = Math.min(100, player.shield + 20);
      player.healing = null;
      emit(state, 'healComplete', { playerId: player.id, healing: type, x: player.x, y: player.y });
    }
  }
}

export function useHealingItem(state, player, type = 'bandage') {
  if (!player?.alive || player.healing || player.reloading || !['bandage', 'potion'].includes(type)) return false;
  if ((player.healingItems?.[type] ?? 0) < 1) return false;
  if (type === 'bandage' && player.health >= 100) return false;
  if (type === 'potion' && player.shield >= 100) return false;
  player.healingItems[type] -= 1;
  player.healing = { type, timer: 3.321, total: 3.321 };
  emit(state, 'heal', { playerId: player.id, healing: type, x: player.x, y: player.y });
  return true;
}

function updateBots(state, dt) {
  for (const bot of state.players) {
    if (!bot.alive || bot.isPlayer) continue;
    updatePlayerTimers(state, bot, dt);
    if (bot.health < 55 && bot.healingItems.bandage > 0 && !bot.healing) useHealingItem(state, bot, 'bandage');
    if (bot.shield < 35 && bot.healingItems.potion > 0 && !bot.healing) useHealingItem(state, bot, 'potion');
    const target = getNearestEnemy(state, bot);
    if (!target) continue;
    const targetDistance = distance(bot, target);
    const stormDistance = Math.hypot(bot.x - state.storm.x, bot.y - state.storm.y);
    const engagementRange = target.isPlayer ? 480 : 320;
    const canEngage = targetDistance < engagementRange;
    let moveX = 0;
    let moveY = 0;

    if (stormDistance > state.storm.radius * 0.82) {
      moveX = state.storm.x - bot.x;
      moveY = state.storm.y - bot.y;
    } else if (canEngage && targetDistance > 260) {
      moveX = target.x - bot.x;
      moveY = target.y - bot.y;
    } else if (canEngage && targetDistance < 135) {
      moveX = bot.x - target.x;
      moveY = bot.y - target.y;
    } else if (canEngage) {
      moveX = -(target.y - bot.y);
      moveY = target.x - bot.x;
    } else {
      const wanderAngle = state.time * 0.18 + bot.id * 1.7;
      moveX = Math.cos(wanderAngle);
      moveY = Math.sin(wanderAngle);
    }
    const jitter = (state.random() - 0.5) * 0.35;
    moveX += Math.cos(jitter) * 0.25;
    moveY += Math.sin(jitter) * 0.25;
    moveEntity(state, bot, moveX, moveY, dt, canEngage ? 145 + (bot.id % 3) * 12 : 105);
    bot.angle = Math.atan2(target.y - bot.y, target.x - bot.x) + (state.random() - 0.5) * 0.38;
    if (canEngage && targetDistance < 480) {
      if (bot.weapon === 'pickaxe' && targetDistance < 75) fireWeapon(state, bot, bot.angle);
      else if (bot.weapon !== 'pickaxe') {
        const before = bot.fireCooldown;
        fireWeapon(state, bot, bot.angle);
        if (bot.fireCooldown > before) bot.fireCooldown *= 2.5;
      }
    }
  }
}

function segmentCircleTime(x1, y1, x2, y2, cx, cy, radius) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(cx - x1, cy - y1) <= radius ? 0 : null;
  const t = clamp(((cx - x1) * dx + (cy - y1) * dy) / lengthSquared, 0, 1);
  const closestX = x1 + dx * t;
  const closestY = y1 + dy * t;
  return Math.hypot(cx - closestX, cy - closestY) <= radius ? t : null;
}

function updateBullets(state, dt) {
  for (let bulletIndex = state.bullets.length - 1; bulletIndex >= 0; bulletIndex -= 1) {
    const bullet = state.bullets[bulletIndex];
    const startX = bullet.x;
    const startY = bullet.y;
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    let remove = bullet.life <= 0 || bullet.x < 0 || bullet.y < 0 || bullet.x > WORLD_SIZE || bullet.y > WORLD_SIZE;
    let hit = null;
    if (!remove) {
      for (const wall of state.walls) {
        if (!wall.blocksBullets) continue;
        const t = segmentCircleTime(startX, startY, bullet.x, bullet.y, wall.x, wall.y, bullet.radius + wall.radius);
        if (t !== null && (!hit || t < hit.t)) hit = { t, kind: 'wall', target: wall };
      }
      for (const resource of state.resources) {
        const t = segmentCircleTime(startX, startY, bullet.x, bullet.y, resource.x, resource.y, bullet.radius + resource.radius);
        if (t !== null && (!hit || t < hit.t)) hit = { t, kind: 'resource', target: resource };
      }
      for (const player of state.players) {
        if (!player.alive || player.id === bullet.ownerId) continue;
        const t = segmentCircleTime(startX, startY, bullet.x, bullet.y, player.x, player.y, bullet.radius + player.radius);
        if (t !== null && (!hit || t < hit.t)) hit = { t, kind: 'player', target: player };
      }
    }
    if (hit) {
      remove = true;
      if (hit.kind === 'wall') {
        const wall = hit.target;
        wall.health -= bullet.damage;
        emit(state, 'wallHit', { structureId: wall.id, x: wall.x, y: wall.y });
        if (wall.health <= 0) {
          const index = state.walls.indexOf(wall);
          if (index >= 0) state.walls.splice(index, 1);
          emit(state, 'structureDestroyed', { structureId: wall.id, x: wall.x, y: wall.y });
        }
      } else if (hit.kind === 'resource') {
        damageResource(state, hit.target, bullet.damage, getPlayer(state, bullet.ownerId));
      } else {
        damagePlayer(state, hit.target, bullet.damage, getPlayer(state, bullet.ownerId));
      }
    }
    if (remove) state.bullets.splice(bulletIndex, 1);
  }
}

export function updateStorm(state, dt) {
  const storm = state.storm;
  storm.phase = Math.floor(state.time / 25);
  if (state.time >= storm.nextShrink && storm.shrinkStart === null) {
    storm.fromRadius = storm.radius;
    storm.toRadius = Math.max(180, storm.radius * 0.62);
    storm.shrinkStart = state.time;
    storm.nextShrink = state.time + 25;
    storm.damage += 1;
    emit(state, 'stormShrink', { radius: storm.toRadius });
  }
  if (storm.shrinkStart !== null) {
    const progress = clamp((state.time - storm.shrinkStart) / 12, 0, 1);
    storm.radius = storm.fromRadius + (storm.toRadius - storm.fromRadius) * progress;
    if (progress >= 1) storm.shrinkStart = null;
  }

  for (const player of getAlivePlayers(state)) {
    if (Math.hypot(player.x - storm.x, player.y - storm.y) > storm.radius) {
      damagePlayer(state, player, dt * (3 + storm.phase * 1.5), null);
    }
  }
}

export function collectPickup(state, player, pickup) {
  if (!player?.alive || !pickup) return false;
  switch (pickup.type) {
    case 'health':
      player.health = Math.min(100, player.health + 35);
      break;
    case 'shield':
      player.shield = Math.min(100, player.shield + 50);
      break;
    case 'ammo':
      if (player.ammo !== Number.POSITIVE_INFINITY) player.reserveAmmo += 45;
      else {
        giveWeapon(player, 'rifle', 30, 60);
        equipWeapon(player, 'rifle');
      }
      rememberWeapon(player);
      break;
    case 'rifle':
      giveWeapon(player, 'rifle', 30, 60);
      equipWeapon(player, 'rifle');
      break;
    case 'shotgun':
      giveWeapon(player, 'shotgun', 5, 25);
      equipWeapon(player, 'shotgun');
      break;
    case 'materials':
      player.materials.wood += 15;
      player.buildMaterials = player.materials.wood;
      break;
    case 'wood':
    case 'stone':
    case 'steel':
      player.materials[pickup.type] += 15;
      player.buildMaterials = player.materials.wood;
      break;
    case 'bandage':
    case 'potion':
      player.healingItems[pickup.type] += 1;
      break;
    default:
      return false;
  }
  emit(state, 'pickup', { playerId: player.id, pickupType: pickup.type, x: pickup.x, y: pickup.y });
  state.messages.push({ text: `تم التقاط ${pickup.type}`, at: state.time });
  state.messages = state.messages.slice(-5);
  return true;
}

function updatePickups(state) {
  for (let index = state.pickups.length - 1; index >= 0; index -= 1) {
    const pickup = state.pickups[index];
    const player = state.players.find((candidate) => candidate.alive && distance(candidate, pickup) < candidate.radius + pickup.radius + 8);
    if (player && collectPickup(state, player, pickup)) state.pickups.splice(index, 1);
  }
}

export function calculateScore(state) {
  const placementBonus = state.placement ? Math.max(0, MAX_PLAYERS + 1 - state.placement) * 25 : 0;
  const victoryBonus = state.status === 'won' ? 1000 : 0;
  return state.kills * 100 + Math.floor(state.time) * 2 + placementBonus + victoryBonus;
}

export function updateScore(state) {
  state.score = calculateScore(state);
  return state.score;
}

export function updateGame(state, dt, input = {}) {
  if (state.status !== 'playing') return state;
  const step = clamp(dt, 0, 0.05);
  state.time += step;

  for (const player of state.players) {
    if (player.isPlayer) updatePlayerTimers(state, player, step);
  }

  const player = state.players[0];
  if (player.alive) {
    if (Number.isFinite(input.aimX) && Number.isFinite(input.aimY)) {
      player.angle = Math.atan2(input.aimY - player.y, input.aimX - player.x);
    }
    if (input.jump && player.jumpCooldown <= 0) {
      player.jumpTimer = 0.45;
      player.jumpCooldown = 2;
      emit(state, 'jump', { playerId: player.id, x: player.x, y: player.y });
    }
    const speed = input.aim ? 120 : input.sprint ? 300 : 215;
    moveEntity(state, player, input.moveX || 0, input.moveY || 0, step, speed);
    if (input.switchWeapon) equipWeapon(player, input.switchWeapon);
    if (input.reload) startReload(state, player);
    if (input.heal) useHealingItem(state, player, input.heal === true ? 'bandage' : input.heal);
    if (input.shoot) fireWeapon(state, player, player.angle);
    if (input.build) buildStructure(state, player, player.angle, input.buildKind || 'wall', input.buildMaterial || 'wood');
  }

  updateBots(state, step);
  updateBullets(state, step);
  updateStorm(state, step);
  updatePickups(state);

  state.spawnTimer -= step;
  if (state.spawnTimer <= 0 && state.pickups.length < 8) {
    spawnPickup(state);
    state.spawnTimer = 7 + state.random() * 4;
  }

  if (state.status === 'playing') {
    const alive = getAlivePlayers(state);
    if (state.players.length > 1 && alive.length === 1 && alive[0].isPlayer) {
      state.status = 'won';
      state.placement = 1;
    } else if (!player.alive) {
      state.status = 'lost';
      state.placement = alive.length + 1;
    }
  }
  updateScore(state);
  return state;
}
