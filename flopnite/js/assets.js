const ASSET_ROOT = new URL('../assets/', import.meta.url);
const TOPDOWN = 'kenney/topdown-shooter/';
const DESERT = 'kenney/desert-shooter/';
const EXPLOSIONS = 'kenney/explosion-pack/';
const GALLERY = 'kenney/shooting-gallery/';
const BLOCK = 'kenney/block-pack/';

export const CHARACTER_DEFINITIONS = Object.freeze({
  player: { directory: 'Soldier 1', prefix: 'soldier1' },
  red: { directory: 'Man Red', prefix: 'manRed' },
  blue: { directory: 'Man Blue', prefix: 'manBlue' },
  robot: { directory: 'Robot 1', prefix: 'robot1' },
  zombie: { directory: 'Zombie 1', prefix: 'zoimbie1' },
  hitman: { directory: 'Hitman 1', prefix: 'hitman1' },
  woman: { directory: 'Woman Green', prefix: 'womanGreen' },
  survivor: { directory: 'Survivor 1', prefix: 'survivor1' },
});

const POSES = ['stand', 'hold', 'gun', 'machine', 'reload', 'silencer'];
// Ground tiles are kept separate from walls/props so maps remain readable.
const CITY_GROUND = ['01', '02', '03', '04', '05', '06'];
const CITY_PROPS = ['20', '30', '40', '50', '60', '80', '100', '120', '150', '200', '250', '300', '400'];
// These are plain sand tiles from the later Desert Shooter tile sheet.
const DESERT_GROUND = ['0055', '0157', '0172'];
const DESERT_PROPS = ['0057', '0058', '0075', '0076'];
const DUNGEON_GROUND = ['0036', '0037', '0038'];
const DUNGEON_PROPS = ['0039', '0040', '0041', '0054', '0055', '0063'];

function assetUrl(path) {
  return new URL(path, ASSET_ROOT).href;
}

function loadImage(path) {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve({ image, path, ok: true });
    image.onerror = () => resolve({ image: null, path, ok: false });
    image.src = assetUrl(path);
  });
}

function tile(path, name) {
  return { path, name, image: null };
}

export async function loadGameAssets() {
  const images = {
    characters: {},
    weapons: {},
    tiles: { city: [], desert: [], dungeon: [] },
    props: { city: [], desert: [], dungeon: [] },
    structures: {},
    effects: {},
    items: {},
  };
  const missing = [];
  const jobs = [];
  const track = (promise, path) => promise.then((result) => {
    if (!result.ok) missing.push(path);
    return result;
  });

  for (const [key, definition] of Object.entries(CHARACTER_DEFINITIONS)) {
    images.characters[key] = {};
    for (const pose of POSES) {
      const path = `${TOPDOWN}${definition.directory}/${definition.prefix}_${pose}.png`;
      jobs.push(track(loadImage(path), path).then((result) => { images.characters[key][pose] = result.image; }));
    }
  }

  const weapons = { pistol: 'weapon_gun.png', rifle: 'weapon_machine.png', shotgun: 'weapon_silencer.png' };
  for (const [key, file] of Object.entries(weapons)) {
    const path = `${TOPDOWN}${file}`;
    jobs.push(track(loadImage(path), path).then((result) => { images.weapons[key] = result.image; }));
  }

  const tileGroups = [
    { theme: 'city', ground: CITY_GROUND, props: CITY_PROPS, root: TOPDOWN + 'Tiles/', prefix: 'tile_', suffix: '.png' },
    { theme: 'desert', ground: DESERT_GROUND, props: DESERT_PROPS, root: `${DESERT}Tiles/Tiles/`, prefix: 'tile_', suffix: '.png' },
    { theme: 'dungeon', ground: DUNGEON_GROUND, props: DUNGEON_PROPS, root: 'kenney/tiny-dungeon/tiles/', prefix: 'tile_', suffix: '.png' },
  ];
  for (const group of tileGroups) {
    for (const [kind, names] of [['ground', group.ground], ['props', group.props]]) {
      for (const name of names) {
        const path = `${group.root}${group.prefix}${name}${group.suffix}`;
        const entry = tile(path, name);
        images[kind === 'ground' ? 'tiles' : 'props'][group.theme].push(entry);
        jobs.push(track(loadImage(path), path).then((result) => { entry.image = result.image; }));
      }
    }
  }

  const structureFiles = {
    wall_wood: 'tileWood.png',
    ramp_wood: 'tileWood.png',
    floor_wood: 'tileWood_flat.png',
    wall_stone: 'tileStone.png',
    ramp_stone: 'tileStone_slope.png',
    floor_stone: 'tileBuilding_stone.png',
    wall_steel: 'tileBuilding_stone.png',
    ramp_steel: 'tileStone_slope.png',
    floor_steel: 'tileBuilding_stone.png',
  };
  for (const [key, file] of Object.entries(structureFiles)) {
    const path = `${BLOCK}${file}`;
    jobs.push(track(loadImage(path), path).then((result) => { images.structures[key] = result.image; }));
  }

  for (let index = 0; index <= 8; index += 1) {
    const path = `${EXPLOSIONS}Regular explosion/regularExplosion${String(index).padStart(2, '0')}.png`;
    jobs.push(track(loadImage(path), path).then((result) => { images.effects[`explosion${index}`] = result.image; }));
  }

  const effects = {
    muzzle: `${GALLERY}Objects/shot_yellow_large.png`,
    muzzleBlue: `${GALLERY}Objects/shot_blue_large.png`,
    crosshair: `${GALLERY}HUD/crosshair_white_large.png`,
  };
  for (const [key, path] of Object.entries(effects)) {
    jobs.push(track(loadImage(path), path).then((result) => { images.effects[key] = result.image; }));
  }

  const items = {
    health: 'health.png', shield: 'shield.png', ammo: 'ammo.png', materials: 'materials.png',
    pistol: 'pistol.png', rifle: 'rifle.png', shotgun: 'shotgun.png', pickaxe: 'pickaxe.png',
    wood: 'wood.png', stone: 'stone.png', steel: 'steel.png', power: 'power.png', green: 'green.png',
  };
  for (const [key, file] of Object.entries(items)) {
    const path = `items/${file}`;
    jobs.push(track(loadImage(path), path).then((result) => { images.items[key] = result.image; }));
  }

  await Promise.all(jobs);
  return { images, missing };
}

export const AUDIO_FILES = {
  laser1: 'laser1.ogg', laser2: 'laser2.ogg', laser3: 'laser3.ogg', zap: 'zap1.ogg',
  explosion: 'explosion.ogg', hit: 'hit.ogg', metalHit: 'metalHit.ogg', heavyHit: 'heavyHit.ogg',
  build: 'build.ogg', footstep: 'footstep.ogg', click: 'click.ogg', confirm: 'confirm.ogg',
  select: 'select.ogg', open: 'open.ogg', error: 'error.ogg', pickup: 'pickup.ogg',
  powerUp: 'powerUp1.ogg', powerUp2: 'powerUp2.ogg', 'battle-loop': 'battle-loop.ogg',
  'menu-loop': 'menu-loop.ogg', 'alt-loop': 'alt-loop.ogg', victory: 'victory.ogg', defeat: 'defeat.ogg',
};

export class AudioManager {
  constructor() {
    this.enabled = true;
    this.unlocked = false;
    this.context = null;
    this.master = null;
    this.buffers = new Map();
    this.loading = new Map();
    this.music = null;
    this.musicGain = null;
    this.musicName = null;
    this.musicVolume = 0.22;
    this.musicToken = 0;
    this.musicPaused = false;
    this.preloaded = false;
  }

  ensureContext() {
    if (this.context) return this.context;
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return null;
    this.context = new Context();
    this.master = this.context.createGain();
    this.master.gain.value = 1;
    this.master.connect(this.context.destination);
    return this.context;
  }

  preload() {
    // Audio is decoded lazily; no HTMLMediaElement Range requests are made.
    this.preloaded = true;
  }

  async load(name) {
    if (this.buffers.has(name)) return this.buffers.get(name);
    if (this.loading.has(name)) return this.loading.get(name);
    const context = this.ensureContext();
    const file = AUDIO_FILES[name];
    if (!context || !file) return null;
    const promise = (async () => {
      const response = await fetch(assetUrl(`audio/${file}`));
      if (!response.ok) throw new Error(`Audio ${response.status}`);
      const data = await response.arrayBuffer();
      const buffer = await context.decodeAudioData(data);
      this.buffers.set(name, buffer);
      return buffer;
    })().finally(() => this.loading.delete(name));
    this.loading.set(name, promise);
    return promise;
  }

  unlock() {
    this.preload();
    this.unlocked = true;
    const context = this.ensureContext();
    if (context?.state === 'suspended') context.resume().catch(() => {});
  }

  play(name, volume = 0.45) {
    if (!this.enabled) return;
    this.preload();
    const context = this.ensureContext();
    if (!context) return;
    this.load(name).then((buffer) => {
      if (!buffer || !this.enabled) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = Math.max(0, Math.min(1, volume));
      source.connect(gain);
      gain.connect(this.master);
      source.start();
    }).catch(() => { /* Audio is optional; gameplay continues without it. */ });
  }

  startMusic(name = 'battle-loop', volume = 0.22) {
    this.preload();
    this.musicName = name;
    this.musicVolume = volume;
    this.musicPaused = false;
    const token = ++this.musicToken;
    if (this.music) {
      try { this.music.stop(); } catch { /* already stopped */ }
    }
    this.music = null;
    this.musicGain = null;
    if (!this.enabled || !this.unlocked) return;
    const context = this.ensureContext();
    if (!context) return;
    this.load(name).then((buffer) => {
      if (!buffer || token !== this.musicToken || !this.enabled || this.musicPaused || this.musicName !== name) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(this.master);
      source.start();
      this.music = source;
      this.musicGain = gain;
    }).catch(() => {});
  }

  stopMusic() {
    this.musicToken += 1;
    if (this.music) {
      try { this.music.stop(); } catch { /* already stopped */ }
    }
    this.music = null;
    this.musicGain = null;
    this.musicName = null;
    this.musicPaused = false;
  }

  pauseMusic() {
    this.musicPaused = true;
    if (this.musicGain && this.context) this.musicGain.gain.setTargetAtTime(0, this.context.currentTime, 0.02);
  }

  resumeMusic() {
    if (!this.enabled) return;
    this.musicPaused = false;
    const context = this.ensureContext();
    if (context?.state === 'suspended') context.resume().catch(() => {});
    if (this.musicGain && this.context) this.musicGain.gain.setTargetAtTime(this.musicVolume, this.context.currentTime, 0.02);
    else if (this.musicName) this.startMusic(this.musicName, this.musicVolume);
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) this.pauseMusic();
    else if (this.unlocked) this.resumeMusic();
  }
}
