import {
  WORLD_SIZE,
  WEAPONS,
  MATERIALS,
  clamp,
  createGame,
  distance,
  getAlivePlayers,
  getNearestEnemy,
  updateGame,
  equipWeapon,
} from './core.js';
import { fetchLeaderboard, submitScore } from './leaderboard.js';
import { AudioManager, loadGameAssets } from './assets.js';

const $ = (selector) => document.querySelector(selector);
const app = $('#app');
const canvas = $('#game-canvas');
const canvas3d = $('#game-canvas-3d');
const aimCrosshair = $('#aim-crosshair');
const ctx = canvas.getContext('2d');
const hud = $('#hud');
const touchControls = $('#touch-controls');
const overlays = ['menu', 'pause-screen', 'result-screen', 'leaderboard-screen', 'credits-screen'];
const keys = new Set();
const view = { width: 0, height: 0, dpr: 1 };
const mouse = { x: 0, y: 0, active: false, shoot: false, aim: false };
const touch = { moveX: 0, moveY: 0, aimX: null, aimY: null, shoot: false, fire: false };
const queued = { build: false, reload: false, heal: null, switchWeapon: null, jump: false };

let game = null;
let paused = false;
let resultShown = false;
let viewMode = 'canvas';
let preferredViewMode = '3d';
let threeScene = null;
let threeScenePromise = null;
let modeSwitchPromise = null;
let lastFrame = performance.now();
let soundOn = true;
let toastTimer = null;
let joystickPointer = null;
let leaderboardReturn = 'menu';
let starting = false;
let lastMessageAt = -1;
let footstepTimer = 0;
let buildKind = 'wall';
let buildMaterial = 'wood';
let effects = [];
const audio = new AudioManager();
const images = {
  characters: {}, weapons: {}, tiles: { city: [], desert: [], dungeon: [] },
  props: { city: [], desert: [], dungeon: [] }, structures: {}, effects: {}, items: {},
};
let mapCache = null;
const assetsPromise = loadGameAssets().then((bundle) => {
  Object.assign(images, bundle.images);
  mapCache = null;
  if (bundle.missing.length) console.warn('Some optional assets could not be loaded:', bundle.missing);
  return bundle;
}).catch((error) => {
  console.error('Asset loading failed; using fallback rendering.', error);
  return null;
});

function setText(selector, value) {
  const element = $(selector);
  if (element) element.textContent = value;
}

function hideOverlays() {
  overlays.forEach((id) => $(`#${id}`)?.classList.add('hidden'));
}

function showOverlay(id) {
  hideOverlays();
  if (id) $(`#${id}`)?.classList.remove('hidden');
}

function isTouchDevice() {
  return window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  view.width = Math.max(1, rect.width || window.innerWidth);
  view.height = Math.max(1, rect.height || window.innerHeight);
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(view.width * view.dpr);
  canvas.height = Math.round(view.height * view.dpr);
  threeScene?.resize(view.width, view.height, view.dpr);
}

function updateViewModeUI() {
  const active3d = viewMode === '3d' && Boolean(game) && Boolean(threeScene);
  app.classList.toggle('mode-3d', active3d);
  canvas3d.classList.toggle('hidden', !active3d);
  const button = $('#view-mode-button');
  button.textContent = viewMode === '3d' ? '2D' : '3D';
  button.setAttribute('aria-label', viewMode === '3d' ? 'تبديل إلى Canvas ثنائي الأبعاد' : 'تبديل إلى Three.js ثلاثي الأبعاد');
  button.setAttribute('aria-pressed', String(viewMode === '3d'));
}

function updateAimCrosshair() {
  const visible = viewMode === '3d' && mouse.active && !isTouchDevice() && Boolean(game) && !paused;
  aimCrosshair.classList.toggle('hidden', !visible);
  if (visible) {
    aimCrosshair.style.left = `${mouse.x}px`;
    aimCrosshair.style.top = `${mouse.y}px`;
  }
}

async function ensureThreeScene() {
  if (threeScene) return threeScene;
  if (!threeScenePromise) {
    threeScenePromise = import('./three-scene.js')
      .then(({ ThreeScene }) => {
        threeScene = new ThreeScene(canvas3d);
        threeScene.resize(view.width, view.height, view.dpr);
        return threeScene;
      })
      .catch((error) => {
        console.warn('Three.js unavailable; using Canvas renderer.', error);
        threeScenePromise = null;
        return null;
      });
  }
  return threeScenePromise;
}

function setViewMode(mode, { announce = true } = {}) {
  if (modeSwitchPromise) return modeSwitchPromise;
  modeSwitchPromise = (async () => {
    const requestedMode = mode === '3d' ? '3d' : 'canvas';
    if (requestedMode === '3d') {
      const scene = await ensureThreeScene();
      viewMode = scene ? '3d' : 'canvas';
      if (!scene && announce) showToast('تعذر تشغيل Three.js؛ تم استخدام Canvas');
    } else {
      viewMode = 'canvas';
    }
    try { localStorage.setItem('flopnite_view_mode', viewMode); } catch { /* optional */ }
    updateViewModeUI();
    resizeCanvas();
    if (announce && viewMode === '3d') showToast('وضع Three.js ثلاثي الأبعاد');
    return viewMode;
  })().finally(() => {
    modeSwitchPromise = null;
  });
  return modeSwitchPromise;
}

function getCamera() {
  const player = game?.players[0] || { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
  const scale = Math.max(0.25, Math.min(view.width / 800, view.height / 800));
  const halfWidth = view.width / (2 * scale);
  const halfHeight = view.height / (2 * scale);
  const x = halfWidth * 2 >= WORLD_SIZE ? WORLD_SIZE / 2 : clamp(player.x, halfWidth, WORLD_SIZE - halfWidth);
  const y = halfHeight * 2 >= WORLD_SIZE ? WORLD_SIZE / 2 : clamp(player.y, halfHeight, WORLD_SIZE - halfHeight);
  return { x, y, scale };
}

function screenToWorld(x, y) {
  if (viewMode === '3d' && threeScene && game) return threeScene.screenToWorld(x, y);
  const camera = getCamera();
  return {
    x: camera.x + (x - view.width / 2) / camera.scale,
    y: camera.y + (y - view.height / 2) / camera.scale,
  };
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 2300);
}

function ensureAudio() {
  if (soundOn) audio.unlock();
}

function playSound(name, volume = 0.45) {
  if (soundOn) audio.play(name, volume);
}

function resetQueuedActions() {
  queued.build = false;
  queued.reload = false;
  queued.heal = null;
  queued.switchWeapon = null;
  queued.jump = false;
}

function updateHUD() {
  if (!game) return;
  const player = game.players[0];
  const alive = getAlivePlayers(game).length;
  const weapon = WEAPONS[player.weapon] || WEAPONS.pistol;
  setText('#alive-count', alive);
  setText('#game-timer', formatTime(game.time));
  setText('#kill-count', game.kills);
  setText('#score-count', game.score);
  setText('#health-text', Math.ceil(player.health));
  setText('#shield-text', Math.ceil(player.shield));
  setText('#weapon-name', weapon.name);
  setText('#ammo-text', player.ammo === Number.POSITIVE_INFINITY ? '∞' : `${player.ammo} / ${player.reserveAmmo}`);
  setText('#material-count', `${player.materials.wood} · ${player.materials.stone} · ${player.materials.steel}`);
  setText('#heal-status', player.healing ? `جارٍ العلاج… ${player.healing.timer.toFixed(1)}` : `علاج: ${player.healingItems.bandage} / درع: ${player.healingItems.potion}`);
  $('#health-bar').style.width = `${clamp(player.health, 0, 100)}%`;
  $('#shield-bar').style.width = `${clamp(player.shield, 0, 100)}%`;
  const outside = distance(player, game.storm) > game.storm.radius;
  $('#storm-warning').classList.toggle('hidden', !outside || !player.alive);
  document.querySelectorAll('[data-weapon]').forEach((button) => {
    const owned = player.ownedWeapons.includes(button.dataset.weapon);
    button.classList.toggle('active', player.weapon === button.dataset.weapon);
    button.disabled = !owned;
  });
  setText('#heal-button', `علاج ${player.healingItems.bandage + player.healingItems.potion}`);
  setText('#build-mode-button', buildKind === 'wall' ? 'جدار' : buildKind === 'ramp' ? 'منحدر' : 'أرضية');
  setText('#material-button', `${MATERIALS[buildMaterial].name} ${player.materials[buildMaterial]}`);
  $('#material-button').setAttribute('aria-label', `المادة المختارة: ${MATERIALS[buildMaterial].name}، الكمية: ${player.materials[buildMaterial]}`);
}

async function startGame() {
  if (starting) return;
  starting = true;
  const startButton = $('#start-button');
  startButton.disabled = true;
  showToast('جارٍ تحميل الشخصيات والأسلحة والأصوات…');
  try {
    await assetsPromise;
    const nameInput = $('#player-name');
    const playerName = nameInput.value.trim().slice(0, 24) || 'Player';
    try { localStorage.setItem('flopnite_player_name', playerName); } catch { /* optional */ }
    game = createGame({ playerName, botCount: 11, seed: Date.now() });
    game.mapTheme = $('#map-select').value || 'city';
    try { localStorage.setItem('flopnite_map', game.mapTheme); } catch { /* optional */ }
    mapCache = null;
    threeScene?.reset();
    await setViewMode(preferredViewMode, { announce: false });
    paused = false;
    resultShown = false;
    effects = [];
    resetQueuedActions();
    lastMessageAt = -1;
    footstepTimer = 0;
    mouse.shoot = false;
    mouse.aim = false;
    mouse.active = false;
    touch.fire = false;
    touch.shoot = false;
    touch.aimX = null;
    touch.aimY = null;
    touch.moveX = 0;
    touch.moveY = 0;
    hideOverlays();
    hud.classList.remove('hidden');
    touchControls.classList.toggle('hidden', !isTouchDevice());
    lastFrame = performance.now();
    ensureAudio();
    audio.startMusic('battle-loop');
    playSound('confirm', 0.5);
    updateHUD();
    showToast('ابقَ داخل الدائرة! العاصفة ستبدأ بعد 20 ثانية');
  } finally {
    starting = false;
    startButton.disabled = false;
  }
}

function endGame() {
  if (resultShown || !game) return;
  resultShown = true;
  hud.classList.add('hidden');
  touchControls.classList.add('hidden');
  const won = game.status === 'won';
  setText('#result-eyebrow', won ? 'VICTORY ROYALE' : 'GAME OVER');
  setText('#result-title', won ? 'أنت الملك!' : 'انتهت الجولة');
  setText('#result-message', won ? 'نجوت من العاصفة وأقصيت كل الأعداء.' : `وصلت إلى المركز ${game.placement} من 12. حاول مرة أخرى!`);
  $('#result-stats').innerHTML = `
    <div><strong>${game.score}</strong><span>النقاط</span></div>
    <div><strong>${game.kills}</strong><span>إقصاءات</span></div>
    <div><strong>${game.placement || 12}</strong><span>المركز</span></div>`;
  showOverlay('result-screen');
  audio.stopMusic();
  playSound(won ? 'victory' : 'defeat', 0.65);
  submitScore({
    player_name: game.players[0].name,
    score: game.score,
    kills: game.kills,
    placement: game.placement || 12,
  }).then((result) => {
    if (!result.online) showToast('حُفظت النتيجة محليًا؛ المتصدرون متصلون عند توفر الشبكة');
  });
}

function pauseGame() {
  if (!game || game.status !== 'playing' || paused) return;
  paused = true;
  mouse.shoot = false;
  mouse.aim = false;
  touch.fire = false;
  touch.shoot = false;
  touch.moveX = 0;
  touch.moveY = 0;
  keys.clear();
  joystickPointer = null;
  joystickKnob.style.transform = 'translate(0, 0)';
  audio.pauseMusic();
  showOverlay('pause-screen');
}

function resumeGame() {
  if (!game || game.status !== 'playing') return;
  paused = false;
  hideOverlays();
  audio.resumeMusic();
  lastFrame = performance.now();
}

function goToMenu() {
  game = null;
  paused = false;
  resultShown = false;
  effects = [];
  threeScene?.reset();
  updateViewModeUI();
  resetQueuedActions();
  hud.classList.add('hidden');
  touchControls.classList.add('hidden');
  audio.stopMusic();
  if (audio.unlocked && soundOn) audio.startMusic('menu-loop');
  showOverlay('menu');
  refreshOnlineStatus();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
}

async function openLeaderboard(returnTo = 'menu') {
  leaderboardReturn = returnTo;
  showOverlay('leaderboard-screen');
  setText('#leaderboard-status', 'جارٍ تحميل المتصدرين…');
  $('#leaderboard-status').className = 'online-status';
  const result = await fetchLeaderboard();
  const list = $('#leaderboard-list');
  if (!result.rows.length) {
    list.innerHTML = '<li class="empty-scores">لا توجد نتائج بعد. كن أول من يسجل نتيجته!</li>';
  } else {
    list.innerHTML = result.rows.map((row) => `
      <li>
        <div class="leader-name">${escapeHtml(row.player_name)}<small>${row.kills || 0} إقصاءات · المركز ${row.placement || 12}</small></div>
        <strong class="leader-score">${Number(row.score) || 0}</strong>
      </li>`).join('');
  }
  setText('#leaderboard-status', result.online ? '✓ متصدرون مباشرو عبر Supabase' : '⚠ عرض نتائج هذا الجهاز — المتصدرون غير متاحين');
  $('#leaderboard-status').className = `online-status ${result.online ? 'online' : 'offline'}`;
}

async function refreshOnlineStatus() {
  const status = $('#online-status');
  if (!status) return;
  const result = await fetchLeaderboard();
  status.textContent = result.online ? '✓ متصل — المتصدرون جاهزون' : '● اللعب المحلي جاهز — المتصدرون عند توفر الشبكة';
  status.className = `online-status ${result.online ? 'online' : 'offline'}`;
}

function currentInput() {
  const player = game?.players[0];
  if (!player) return {};
  let moveX = 0;
  let moveY = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
  moveX += touch.moveX;
  moveY += touch.moveY;

  let aimX = player.x + Math.cos(player.angle) * 100;
  let aimY = player.y + Math.sin(player.angle) * 100;
  if (mouse.active) {
    const world = screenToWorld(mouse.x, mouse.y);
    aimX = world.x;
    aimY = world.y;
  }
  if (touch.aimX !== null && touch.aimY !== null) {
    aimX = touch.aimX;
    aimY = touch.aimY;
  } else if (touch.fire || touch.shoot) {
    const nearest = getNearestEnemy(game, player);
    if (nearest) { aimX = nearest.x; aimY = nearest.y; }
  }
  return {
    moveX, moveY, aimX, aimY,
    shoot: mouse.shoot || touch.fire || touch.shoot,
    sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    aim: mouse.aim,
    jump: queued.jump,
    reload: queued.reload,
    heal: queued.heal,
    switchWeapon: queued.switchWeapon,
    build: queued.build,
    buildKind,
    buildMaterial,
  };
}

function drawImageCentered(image, x, y, width, height, rotation = 0, alpha = 1) {
  if (!image) return false;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = alpha;
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  ctx.restore();
  return true;
}

function drawItem(image, x, y, size, rotation = 0, alpha = 1) {
  if (!image) return false;
  const ratio = (image.width || 1) / (image.height || 1);
  const width = ratio >= 1 ? size : size * ratio;
  const height = ratio >= 1 ? size / ratio : size;
  return drawImageCentered(image, x, y, width, height, rotation, alpha);
}

function getTiles(theme, kind = 'ground') {
  const collection = kind === 'ground' ? images.tiles : images.props;
  return collection[theme]?.length ? collection[theme] : collection.city;
}

function buildMapCache(theme) {
  const cache = document.createElement('canvas');
  cache.width = WORLD_SIZE;
  cache.height = WORLD_SIZE;
  const cacheContext = cache.getContext('2d');
  const ground = getTiles(theme, 'ground');
  const props = getTiles(theme, 'props');
  const tileSize = theme === 'dungeon' ? 32 : 64;
  cacheContext.imageSmoothingEnabled = theme === 'city';
  cacheContext.fillStyle = theme === 'desert' ? '#b98b52' : theme === 'dungeon' ? '#171522' : '#17223a';
  cacheContext.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);

  for (let y = 0; y < WORLD_SIZE; y += tileSize) {
    for (let x = 0; x < WORLD_SIZE; x += tileSize) {
      const gx = x / tileSize;
      const gy = y / tileSize;
      const index = Math.abs((gx * 13 + gy * 7 + gx * gy * 3) % Math.max(1, ground.length));
      const tile = ground[index];
      if (tile?.image) cacheContext.drawImage(tile.image, x, y, tileSize, tileSize);
      else {
        cacheContext.fillStyle = (gx + gy) % 2 ? '#26334b' : '#1d293e';
        cacheContext.fillRect(x, y, tileSize, tileSize);
      }
    }
  }

  // Sparse real props provide landmarks without turning the floor into a patchwork.
  const propSize = theme === 'dungeon' ? 48 : 64;
  for (let index = 0; index < 10 && props.length; index += 1) {
    const x = 128 + ((index * 347) % (WORLD_SIZE - 256));
    const y = 128 + ((index * 223) % (WORLD_SIZE - 256));
    if (Math.hypot(x - 800, y - 800) < 105) continue;
    const prop = props[(index * 5) % props.length];
    if (prop?.image) {
      cacheContext.save();
      cacheContext.globalAlpha = 0.82;
      cacheContext.drawImage(prop.image, x - propSize / 2, y - propSize / 2, propSize, propSize);
      cacheContext.restore();
    }
  }
  cacheContext.strokeStyle = theme === 'desert' ? '#fbbf24' : '#67e8f9';
  cacheContext.lineWidth = 8;
  cacheContext.strokeRect(4, 4, WORLD_SIZE - 8, WORLD_SIZE - 8);
  mapCache = { theme, canvas: cache };
  return mapCache;
}

function drawArena() {
  const theme = game.mapTheme || 'city';
  if (!mapCache || mapCache.theme !== theme) buildMapCache(theme);
  ctx.drawImage(mapCache.canvas, 0, 0);
}

function drawResources() {
  for (const resource of game.resources) {
    const image = images.items[resource.type] || images.items.materials;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath(); ctx.ellipse(resource.x, resource.y + 15, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (!drawItem(image, resource.x, resource.y, 32)) {
      ctx.fillStyle = MATERIALS[resource.type].color;
      ctx.beginPath(); ctx.arc(resource.x, resource.y, resource.radius, 0, Math.PI * 2); ctx.fill();
    }
    if (resource.health < resource.maxHealth) {
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(resource.x - 20, resource.y - 30, 40, 4);
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(resource.x - 20, resource.y - 30, 40 * resource.health / resource.maxHealth, 4);
    }
  }
}

function drawStorm(camera) {
  const storm = game.storm;
  const width = view.width / camera.scale;
  const height = view.height / camera.scale;
  ctx.save();
  ctx.fillStyle = 'rgba(76, 29, 149, 0.43)';
  ctx.beginPath();
  ctx.rect(camera.x - width / 2 - 30, camera.y - height / 2 - 30, width + 60, height + 60);
  ctx.arc(storm.x, storm.y, storm.radius, 0, Math.PI * 2, true);
  ctx.fill('evenodd');
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.8)';
  ctx.lineWidth = 5 / camera.scale;
  ctx.setLineDash([18 / camera.scale, 12 / camera.scale]);
  ctx.beginPath(); ctx.arc(storm.x, storm.y, storm.radius, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function pickupImage(type) {
  if (type === 'bandage') return images.items.health;
  if (type === 'potion') return images.items.shield;
  if (type === 'materials') return images.items.materials;
  return images.items[type];
}

function drawPickups() {
  const symbols = { health: '+', shield: 'S', ammo: 'A', rifle: 'R', shotgun: 'G', materials: 'M', bandage: '+', potion: 'P', wood: 'W', stone: 'T', steel: 'I' };
  const colors = { health: '#fb7185', shield: '#67e8f9', ammo: '#fbbf24', rifle: '#60a5fa', shotgun: '#f472b6', materials: '#a78bfa', bandage: '#fb7185', potion: '#67e8f9', wood: '#b7791f', stone: '#94a3b8', steel: '#cbd5e1' };
  for (const pickup of game.pickups) {
    const pulse = 1 + Math.sin(game.time * 4 + pickup.id) * 0.08;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath(); ctx.ellipse(pickup.x, pickup.y + 17, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = colors[pickup.type] || '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(pickup.x, pickup.y, 24 * pulse, 0, Math.PI * 2); ctx.stroke();
    if (!drawItem(pickupImage(pickup.type), pickup.x, pickup.y, 38 * pulse)) {
      ctx.fillStyle = colors[pickup.type] || '#fbbf24';
      ctx.beginPath(); ctx.arc(pickup.x, pickup.y, pickup.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111629'; ctx.font = 'bold 18px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(symbols[pickup.type] || '?', pickup.x, pickup.y + 1);
    }
  }
}

function drawWalls() {
  for (const wall of game.walls) {
    const healthRatio = clamp(wall.health / wall.maxHealth, 0, 1);
    const image = images.structures[`${wall.kind}_${wall.material}`] || images.structures[`wall_${wall.material}`];
    const size = wall.kind === 'floor' ? 68 : 62;
    const height = wall.kind === 'floor' ? 68 : 78;
    if (!drawImageCentered(image, wall.x, wall.y, size, height, wall.angle, 0.62 + healthRatio * 0.38)) {
      ctx.save(); ctx.translate(wall.x, wall.y); ctx.rotate(wall.angle);
      ctx.fillStyle = MATERIALS[wall.material]?.color || '#8b5cf6';
      ctx.fillRect(-wall.radius, -12, wall.radius * 2, 24);
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.strokeRect(-wall.radius, -12, wall.radius * 2, 24);
      ctx.restore();
    }
    if (wall.kind !== 'floor') {
      const width = 52;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'; ctx.fillRect(wall.x - width / 2, wall.y - 42, width, 5);
      ctx.fillStyle = '#34d399'; ctx.fillRect(wall.x - width / 2, wall.y - 42, width * healthRatio, 5);
    }
  }
}

function drawBullets() {
  ctx.lineCap = 'round';
  for (const bullet of game.bullets) {
    const angle = Math.atan2(bullet.vy, bullet.vx);
    ctx.strokeStyle = bullet.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bullet.x - bullet.vx * 0.035, bullet.y - bullet.vy * 0.035);
    ctx.lineTo(bullet.x, bullet.y);
    ctx.stroke();
    const image = bullet.color === '#67e8f9' ? images.effects.muzzleBlue : images.effects.muzzle;
    drawImageCentered(image, bullet.x, bullet.y, 20, 20, angle, 0.9);
  }
}

function drawExplosion(x, y, age) {
  if (age < 0 || age > 0.85) return;
  const frame = Math.min(8, Math.floor(age / 0.09));
  const image = images.effects[`explosion${frame}`];
  const size = 72 + age * 100;
  if (!drawImageCentered(image, x, y, size, size, 0, 1 - age / 0.85)) {
    ctx.fillStyle = `rgba(251, 146, 60, ${1 - age / 0.85})`;
    ctx.beginPath(); ctx.arc(x, y, size / 3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawEffects() {
  const now = performance.now() / 1000;
  effects = effects.filter((effect) => now - effect.started < effect.duration);
  for (const effect of effects) {
    const age = now - effect.started;
    if (effect.type === 'death') drawExplosion(effect.x, effect.y, age);
    else if (effect.type === 'hit' || effect.type === 'resource') {
      ctx.fillStyle = `rgba(251, 191, 36, ${1 - age / effect.duration})`;
      for (let index = 0; index < 5; index += 1) {
        const angle = index * 1.7 + effect.x;
        const radius = 8 + age * 70;
        ctx.beginPath(); ctx.arc(effect.x + Math.cos(angle) * radius, effect.y + Math.sin(angle) * radius, 3, 0, Math.PI * 2); ctx.fill();
      }
    } else if (effect.type === 'build') {
      ctx.strokeStyle = `rgba(103, 232, 249, ${1 - age / effect.duration})`;
      ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(effect.x, effect.y, 20 + age * 50, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

function characterSet(player) {
  const keys = ['player', 'red', 'blue', 'robot', 'zombie', 'hitman', 'woman', 'survivor'];
  const key = player.isPlayer ? 'player' : keys[player.id % keys.length];
  return images.characters[key] || images.characters.player || {};
}

function characterPose(player) {
  if (player.reloading || (player.ammo !== Number.POSITIVE_INFINITY && player.ammo <= 0 && player.reserveAmmo > 0)) return 'reload';
  if (player.healing) return 'hold';
  if (player.moving) return Math.floor((player.animationTime || 0) * 8) % 2 ? 'hold' : 'stand';
  return 'stand';
}

function drawPlayers(camera) {
  const uiScale = 1 / camera.scale;
  for (const player of game.players) {
    if (!player.alive) continue;
    const jumpLift = player.jumpTimer > 0 ? Math.sin((player.jumpTimer / 0.45) * Math.PI) * 12 : 0;
    const x = player.x;
    const y = player.y - jumpLift;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath(); ctx.ellipse(player.x, player.y + 17, 25 - jumpLift * 0.3, 9 - jumpLift * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    if (player.isPlayer) {
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, player.radius + 8, 0, Math.PI * 2); ctx.stroke();
    }

    const set = characterSet(player);
    const pose = characterPose(player);
    const character = set[pose] || set.stand;
    const drawn = drawImageCentered(character, x, y, 54, 64, player.angle, player.hitFlash > 0 ? 0.65 : 1);
    if (!drawn) {
      ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : player.color;
      ctx.beginPath(); ctx.arc(x, y, player.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(9, 11, 24, 0.65)'; ctx.lineWidth = 3; ctx.stroke();
    }

    const weapon = WEAPONS[player.weapon] || WEAPONS.pistol;
    const showWeapon = !player.reloading && !player.healing && pose !== 'reload';
    if (showWeapon) {
      const recoil = player.fireCooldown > weapon.cooldown * 0.65 ? -5 : 0;
      const handDistance = 25 + recoil;
      const handX = x + Math.cos(player.angle) * handDistance;
      const handY = y + Math.sin(player.angle) * handDistance;
      const rotation = player.weapon === 'pickaxe' ? player.angle + Math.PI / 2 : player.angle;
      drawItem(images.items[weapon.item], handX, handY, player.weapon === 'pickaxe' ? 38 : 32, rotation, 0.98);
      if (player.fireCooldown > weapon.cooldown * 0.65 && !weapon.melee) {
        drawImageCentered(images.effects.muzzle, x + Math.cos(player.angle) * 43, y + Math.sin(player.angle) * 43, 25, 25, player.angle, 0.85);
      }
    }
    if (player.healing) {
      const item = player.healing.type === 'bandage' ? images.items.health : images.items.shield;
      drawItem(item, x + Math.cos(player.angle) * 25, y + Math.sin(player.angle) * 25, 24, 0, 0.65 + Math.sin(performance.now() / 90) * 0.25);
    }

    const barWidth = 48 * uiScale;
    const barY = y - 42 * uiScale;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(x - barWidth / 2, barY, barWidth, 6 * uiScale);
    ctx.fillStyle = player.isPlayer ? '#fbbf24' : '#fb7185';
    ctx.fillRect(x - barWidth / 2, barY, barWidth * clamp(player.health / 100, 0, 1), 6 * uiScale);
    ctx.fillStyle = '#f8fafc'; ctx.font = `${12 * uiScale}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(player.name, x, y - 48 * uiScale);
  }
}

function render() {
  updateAimCrosshair();
  const now = performance.now() / 1000;
  effects = effects.filter((effect) => now - effect.started < effect.duration);
  if (viewMode === '3d' && threeScene && game) {
    threeScene.render(game, view, effects);
    return;
  }
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);
  if (!game) {
    ctx.fillStyle = 'rgba(103, 232, 249, 0.08)';
    for (let index = 0; index < 18; index += 1) {
      const x = (index * 173 + performance.now() * 0.008) % (view.width + 80) - 40;
      const y = (index * 97) % view.height;
      ctx.beginPath(); ctx.arc(x, y, 2 + index % 3, 0, Math.PI * 2); ctx.fill();
    }
    return;
  }
  const camera = getCamera();
  ctx.save();
  ctx.translate(view.width / 2, view.height / 2);
  ctx.scale(camera.scale, camera.scale);
  ctx.translate(-camera.x, -camera.y);
  drawArena();
  drawResources();
  drawPickups();
  drawWalls();
  drawBullets();
  drawPlayers(camera);
  drawEffects();
  drawStorm(camera);
  ctx.restore();
  if (mouse.active && !isTouchDevice()) drawImageCentered(images.effects.crosshair, mouse.x, mouse.y, 34, 34, 0, 0.85);
}

function addEventEffect(type, event, duration, now) {
  const player = game.players.find((candidate) => candidate.id === event.playerId);
  const x = event.x ?? player?.x;
  const y = event.y ?? player?.y;
  if (x == null || y == null) return;
  effects.push({
    type, x, y,
    angle: event.angle ?? player?.angle ?? 0,
    started: now,
    duration,
  });
}

function consumeEvents() {
  if (!game) return;
  const events = game.events.splice(0);
  const now = performance.now() / 1000;
  for (const event of events) {
    if (event.type === 'shot') {
      const sound = event.weapon === 'rifle' ? 'laser2' : event.weapon === 'shotgun' ? 'laser3' : 'laser1';
      playSound(sound, event.playerId === game.players[0].id ? 0.28 : 0.12);
      addEventEffect('shot', event, 0.18, now);
    } else if (event.type === 'melee') {
      playSound('zap', 0.2);
      addEventEffect('melee', event, 0.28, now);
    } else if (event.type === 'hit') {
      playSound('hit', 0.2);
      addEventEffect('hit', event, 0.35, now);
    } else if (event.type === 'death') {
      playSound('explosion', 0.32);
      addEventEffect('death', event, 0.85, now);
    } else if (event.type === 'build') {
      playSound('build', 0.35);
      addEventEffect('build', event, 0.45, now);
    } else if (event.type === 'pickup') {
      playSound('pickup', 0.35);
      addEventEffect('pickup', event, 0.5, now);
    } else if (event.type === 'reload') {
      playSound('select', 0.25);
      addEventEffect('reload', event, 0.35, now);
    } else if (event.type === 'reloadComplete') {
      playSound('confirm', 0.25);
      addEventEffect('reloadComplete', event, 0.4, now);
    } else if (event.type === 'heal') {
      playSound('powerUp', 0.35);
      addEventEffect('heal', event, 0.5, now);
    } else if (event.type === 'healComplete') {
      playSound('powerUp2', 0.3);
      addEventEffect('healComplete', event, 0.5, now);
    } else if (event.type === 'resourceDestroyed') {
      playSound('metalHit', 0.25);
      addEventEffect('resource', event, 0.4, now);
    } else if (event.type === 'resourceHit') {
      addEventEffect('resourceHit', event, 0.18, now);
    } else if (event.type === 'wallHit') {
      playSound('metalHit', 0.12);
      addEventEffect('wallHit', event, 0.18, now);
    } else if (event.type === 'structureDestroyed') {
      playSound('explosion', 0.2);
      addEventEffect('structureDestroyed', event, 0.65, now);
    } else if (event.type === 'jump') {
      addEventEffect('jump', event, 0.35, now);
    } else if (event.type === 'stormShrink') showToast('العاصفة تنكمش! انتقل إلى المنطقة الآمنة');
  }
}

function frame(now) {
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  if (game && !paused && game.status === 'playing') {
    const player = game.players[0];
    const input = currentInput();
    updateGame(game, dt, input);
    resetQueuedActions();
    consumeEvents();
    if (Math.hypot(input.moveX || 0, input.moveY || 0) > 0.1 && player.alive) {
      footstepTimer -= dt;
      if (footstepTimer <= 0) { playSound('footstep', 0.12); footstepTimer = 0.38; }
    } else footstepTimer = 0;
    updateHUD();
    if (game.status !== 'playing') endGame();
  } else if (game) consumeEvents();
  render();
  requestAnimationFrame(frame);
}

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function updateTouchAim(event) {
  const position = pointerPosition(event);
  const world = screenToWorld(position.x, position.y);
  touch.aimX = world.x;
  touch.aimY = world.y;
}

canvas.addEventListener('pointerdown', (event) => {
  if (!game || paused || game.status !== 'playing') return;
  ensureAudio();
  if (event.pointerType === 'mouse') {
    const position = pointerPosition(event);
    mouse.x = position.x; mouse.y = position.y; mouse.active = true;
    if (event.button === 2) mouse.aim = true;
    else { mouse.shoot = true; }
  } else {
    touch.shoot = true;
    updateTouchAim(event);
    canvas.setPointerCapture?.(event.pointerId);
  }
  event.preventDefault();
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse') {
    const position = pointerPosition(event);
    mouse.x = position.x; mouse.y = position.y; mouse.active = true;
  } else if (touch.shoot) updateTouchAim(event);
});
window.addEventListener('pointerup', (event) => {
  if (event.pointerType === 'mouse') {
    if (event.button === 2) mouse.aim = false;
    else mouse.shoot = false;
  } else { touch.shoot = false; touch.aimX = null; touch.aimY = null; }
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

const joystick = $('#joystick');
const joystickKnob = $('#joystick-knob');
function moveJoystick(event) {
  const rect = joystick.getBoundingClientRect();
  const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
  const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
  const length = Math.hypot(dx, dy) || 1;
  const scale = length > 1 ? 1 / length : 1;
  touch.moveX = dx * scale;
  touch.moveY = dy * scale;
  joystickKnob.style.transform = `translate(${touch.moveX * 34}px, ${touch.moveY * 34}px)`;
}
joystick.addEventListener('pointerdown', (event) => {
  joystickPointer = event.pointerId;
  joystick.setPointerCapture?.(event.pointerId);
  moveJoystick(event); event.preventDefault();
});
joystick.addEventListener('pointermove', (event) => { if (event.pointerId === joystickPointer) moveJoystick(event); });
function releaseJoystick(event) {
  if (event.pointerId !== joystickPointer) return;
  joystickPointer = null;
  touch.moveX = 0; touch.moveY = 0;
  joystickKnob.style.transform = 'translate(0, 0)';
}
joystick.addEventListener('pointerup', releaseJoystick);
joystick.addEventListener('pointercancel', releaseJoystick);

const fireButton = $('#fire-button');
fireButton.addEventListener('pointerdown', (event) => {
  touch.fire = true; ensureAudio(); fireButton.setPointerCapture?.(event.pointerId); event.preventDefault();
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((eventName) => fireButton.addEventListener(eventName, () => { touch.fire = false; }));
$('#jump-button').addEventListener('click', () => { queued.jump = true; ensureAudio(); });
$('#build-button').addEventListener('click', () => { queued.build = true; ensureAudio(); });
$('#reload-button').addEventListener('click', () => { queued.reload = true; ensureAudio(); });
$('#build-mode-button').addEventListener('click', () => {
  buildKind = buildKind === 'wall' ? 'ramp' : buildKind === 'ramp' ? 'floor' : 'wall';
  playSound('select', 0.2); updateHUD();
});
$('#material-button').addEventListener('click', () => {
  const materials = Object.keys(MATERIALS);
  buildMaterial = materials[(materials.indexOf(buildMaterial) + 1) % materials.length];
  playSound('select', 0.2); updateHUD();
});
$('#heal-button').addEventListener('click', () => {
  const player = game?.players[0];
  if (!player) return;
  const type = player.health < 100 && player.healingItems.bandage > 0 ? 'bandage' : 'potion';
  queued.heal = type; ensureAudio();
});
document.querySelectorAll('[data-weapon]').forEach((button) => button.addEventListener('click', () => {
  if (!game) return;
  if (equipWeapon(game.players[0], button.dataset.weapon)) playSound('select', 0.2);
  else showToast('لم يتم جمع هذا السلاح بعد');
  updateHUD();
}));

window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.repeat) return;
  const weaponKeys = { Digit1: 'pickaxe', Digit2: 'pistol', Digit3: 'rifle', Digit4: 'shotgun' };
  if (weaponKeys[event.code]) queued.switchWeapon = weaponKeys[event.code];
  if (event.code === 'KeyE') queued.build = true;
  if (event.code === 'KeyC') { buildKind = 'ramp'; queued.build = true; }
  if (event.code === 'KeyF') { buildKind = 'floor'; queued.build = true; }
  if (event.code === 'KeyR') queued.reload = true;
  if (event.code === 'KeyH') queued.heal = 'bandage';
  if (event.code === 'KeyK') queued.heal = 'potion';
  if (event.code === 'KeyJ') queued.jump = true;
  if (event.code === 'KeyM') {
    const materials = Object.keys(MATERIALS);
    buildMaterial = materials[(materials.indexOf(buildMaterial) + 1) % materials.length];
  }
  if (event.code === 'Space') queued.jump = true;
  if (event.code === 'Escape' && game?.status === 'playing') paused ? resumeGame() : pauseGame();
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => {
  keys.clear(); mouse.shoot = false; mouse.aim = false; touch.fire = false; touch.shoot = false;
});

$('#start-button').addEventListener('click', startGame);
$('#restart-button').addEventListener('click', startGame);
$('#pause-button').addEventListener('click', pauseGame);
$('#resume-button').addEventListener('click', resumeGame);
$('#pause-menu-button').addEventListener('click', goToMenu);
$('#result-menu-button').addEventListener('click', goToMenu);
$('#view-mode-button').addEventListener('click', async () => {
  preferredViewMode = viewMode === '3d' ? 'canvas' : '3d';
  await setViewMode(preferredViewMode);
});
$('#menu-leaderboard-button').addEventListener('click', () => openLeaderboard('menu'));
$('#credits-button').addEventListener('click', () => showOverlay('credits-screen'));
$('#close-credits-button').addEventListener('click', () => showOverlay('menu'));
$('#credits-done-button').addEventListener('click', () => showOverlay('menu'));
$('#pause-leaderboard-button').addEventListener('click', () => openLeaderboard('pause-screen'));
$('#result-leaderboard-button').addEventListener('click', () => openLeaderboard('result-screen'));
$('#close-leaderboard-button').addEventListener('click', () => showOverlay(leaderboardReturn));
$('#leaderboard-done-button').addEventListener('click', () => showOverlay(leaderboardReturn));
$('#sound-button').addEventListener('click', () => {
  soundOn = !soundOn;
  audio.setEnabled(soundOn);
  $('#sound-button').textContent = soundOn ? 'SND' : 'MUTE';
  $('#sound-button').setAttribute('aria-label', soundOn ? 'كتم الصوت' : 'تشغيل الصوت');
  if (soundOn) {
    ensureAudio();
    audio.startMusic(game ? 'battle-loop' : 'menu-loop');
    playSound('click', 0.25);
  }
});

document.querySelectorAll('button').forEach((button) => button.addEventListener('click', () => {
  ensureAudio(); playSound('click', 0.18);
}));
window.addEventListener('pointerdown', () => {
  ensureAudio();
  if (!game && soundOn) audio.startMusic('menu-loop');
}, { once: true });

window.addEventListener('resize', resizeCanvas);
try {
  const savedName = localStorage.getItem('flopnite_player_name');
  if (savedName) $('#player-name').value = savedName;
  const savedMap = localStorage.getItem('flopnite_map');
  if (['city', 'desert', 'dungeon'].includes(savedMap)) $('#map-select').value = savedMap;
  const savedViewMode = localStorage.getItem('flopnite_view_mode');
  if (['canvas', '3d'].includes(savedViewMode)) preferredViewMode = savedViewMode;
} catch { /* optional */ }

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

resizeCanvas();
updateViewModeUI();
showOverlay('menu');
refreshOnlineStatus();
requestAnimationFrame(frame);
