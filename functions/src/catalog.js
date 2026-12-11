// Server-side authoritative economy catalog matching Arab Kingdom client constants verbatim.

export const GAME_DEFAULTS = {
  maxLives: 5,
  lifeMinutes: 25,
  startCoins: 2000,
  startGems: 50,
  winCoins: 50,
  startBoosters: { hammer: 3, arrow: 2, cannon: 2, shuffle: 3 },
  startHelpers: { rocket: 2, propeller: 2, light: 1 },
  dailyGiftCoins: 100,
  maxClanMembers: 50,
};

export const BASE_GEM_PRICE = { gems: 1000, usd: 0.99 };
export const DISCOUNT_STEP = 0.1;
const GEM_SIZES = [1000, 2500, 5000, 10000, 25000, 50000];
const cents = (n) => Math.round(n * 100) / 100;

export const GEM_PACKS = GEM_SIZES.map((gems, i) => {
  const perGem = BASE_GEM_PRICE.usd / BASE_GEM_PRICE.gems;
  const raw = gems * perGem * (1 - DISCOUNT_STEP) ** i;
  return {
    id: `gems-${gems}`,
    gems,
    usd: cents(raw),
    discount: Math.round((1 - (1 - DISCOUNT_STEP) ** i) * 100 + 1e-9),
  };
});

export const GEM_PACK_MAP = Object.fromEntries(GEM_PACKS.map((p) => [p.id, p]));

export const COIN_PACKS = [
  { id: 'coins-500', coins: 500, gems: 10 },
  { id: 'coins-1500', coins: 1500, gems: 25 },
  { id: 'coins-4000', coins: 4000, gems: 60 },
];

export const BOOSTER_PRICES = {
  hammer: 300,
  arrow: 400,
  cannon: 600,
  shuffle: 200,
  lives: 900,
};

export const BUNDLE_BOOSTERS = ['hammer', 'arrow', 'cannon', 'shuffle'];
export const BUNDLE_PRICE = Math.round(
  BUNDLE_BOOSTERS.reduce((sum, k) => sum + BOOSTER_PRICES[k], 0) * 0.75,
);

export const FRAMES = [
  { id: 'gold_crown', gems: 120 },
  { id: 'amethyst', gems: 150 },
  { id: 'frost_crystal', gems: 180 },
  { id: 'dragon_ember', gems: 220 },
  { id: 'spring_blossom', gems: 160 },
  { id: 'moon_dream', gems: 260 },
  { id: 'celestial_wings', gems: 320 },
  { id: 'neon_pulse', gems: 240 },
  { id: 'sapphire_storm', gems: 300 },
  { id: 'royal_amethyst', gems: 400 },
];
export const FRAME_MAP = Object.fromEntries(FRAMES.map((f) => [f.id, f]));

export const WHEEL_FREE_MS = 4 * 3600e3;
export const WHEEL_EXTRA_COST = 15;
export const WHEEL_FULL_LIVES_COINS = 120;

export const WHEEL_PRIZES = [
  { id: 'coins150', type: 'coins', amount: 150, weight: 22 },
  { id: 'gems5', type: 'gems', amount: 5, weight: 18 },
  { id: 'coins250', type: 'coins', amount: 250, weight: 20 },
  { id: 'hammer', type: 'booster', booster: 'hammer', weight: 8 },
  { id: 'coins500', type: 'coins', amount: 500, weight: 14 },
  { id: 'gems15', type: 'gems', amount: 15, weight: 10 },
  { id: 'lives', type: 'lives', amount: 3, weight: 6 },
  { id: 'royal', type: 'gems', amount: 50, weight: 2, jackpot: true },
];

export const CHESTS = {
  daily_gift: { id: 'daily_gift', currency: 'free', cost: 0 },
  silver_chest: {
    id: 'silver_chest',
    currency: 'coins',
    cost: 500,
    loot: [
      { id: 'coins_600', type: 'coins', amount: 600, weight: 35 },
      { id: 'hammer_2', type: 'booster', booster: 'hammer', amount: 2, weight: 25 },
      { id: 'shuffle_2', type: 'booster', booster: 'shuffle', amount: 2, weight: 25 },
      { id: 'rocket_1', type: 'helper', helper: 'rocket', amount: 1, weight: 15 },
    ],
  },
  royal_chest: {
    id: 'royal_chest',
    currency: 'gems',
    cost: 25,
    loot: [
      { id: 'coins_2000', type: 'coins', amount: 2000, weight: 30 },
      { id: 'cannon_2', type: 'booster', booster: 'cannon', amount: 2, weight: 25 },
      { id: 'light_1', type: 'helper', helper: 'light', amount: 1, weight: 25 },
      { id: 'gems_40', type: 'gems', amount: 40, weight: 10 },
      { id: 'lives_5', type: 'lives', amount: 5, weight: 10 },
    ],
  },
};

export function pickWeighted(items, randFloat) {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.min(Math.max(0, randFloat), 0.999999999) * total;
  for (const item of items) {
    r -= item.weight;
    if (r < 0) return item;
  }
  return items[items.length - 1];
}

export function isValidId(id) {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function isValidRequestId(id) {
  return typeof id === 'string' && id.length >= 6 && id.length <= 80 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function normalizePhone(raw) {
  const cleaned = String(raw || '').replace(/[\s()-]/g, '').trim();
  if (!/^\+?[0-9]{7,18}$/.test(cleaned)) return null;
  return cleaned;
}

export function sanitizeName(raw, fallback = 'Player') {
  const clean = String(raw || '').trim().slice(0, 24);
  return clean || fallback;
}

export function computeRegeneratedLives(user, nowMs = Date.now()) {
  const maxLives = GAME_DEFAULTS.maxLives;
  const stepMs = GAME_DEFAULTS.lifeMinutes * 60000;
  let lives = Math.max(0, Math.min(maxLives, Number(user.lives ?? maxLives)));
  let lifeAt = Number(user.lifeAt || 0);
  while (lives < maxLives && lifeAt > 0 && nowMs >= lifeAt) {
    lives += 1;
    lifeAt += stepMs;
  }
  if (lives >= maxLives) {
    lifeAt = 0;
  }
  return { lives, lifeAt };
}

export const LEVEL_SESSION_TTL_MS = 4 * 3600_000;
export const LEVEL_MIN_WIN_MS = 3000;

export const LEVEL_MOVES = [18,18,18,18,18,18,18,18,18,18,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,16,18,17,15,17,15,15,17,15,15,15,19,15,15,16,18,20,22,20,19,22,15,20,16,21,15,17,15,15,15,27,27,23,35,22,22,15,19,15,27,23,20,15,15,18,15,24,27,15,16,15,17,16,23,21,15,16,15,23,18,28,15,27,15,23,26,15,25,15,20,15,18,22,19,15,25,15,15,15,35,20,19,26,23,16,23,17,21,27,18,21,29,25,15,15,15,17,24,15,22,27,15,23,20,19,22,19,15,23,15,15,23,23,15,19,22,27,26,21,43,21,15,20,19,18,15,27,15,19,19,22,15,15,15,15,19,22,25,17,58,27,28,15,15,28,19,26,18,15,19,19,18,15,20,15,29,15,15,28,19,20,15,15,21,22,20,17,28,17,57,24,21,16,19,15,15,15,27,28,27,27,15,23,27,19,15,15,15,15,15,16,15,15,21,15,15,15,15,15,39,15,15,27,21,15,21,19,15,15,39,22,15,17,15,18,15,20,19,20,46,23,24,15,22,16,33,33,20,15,27,16,15,15,15,15,29,29,29,23,23,16,15,15,15,17,27,21,17,28,34,25,23,22,28,29,26,28,24,24,18,23,33,34,26,20,35,32,15,15,26,17,15,27,16,27,23,15,44,25,60,17,29,31,17,22,27,15,26,34,20,30,18,26,29,35,16,15,23,32,41,18,20,15,15,18,26,15,15,31,32,28,30,16,26,27,15,21,16,25,35,35,18,15,20,27,33,22,24,25,26,20,15,18,33,16,16,24,26,27,41,33,27,15,18,34,33,36,17,18,58,15,18,15,26,16,22,21,29,29,39,23,18,18,28,15,19,18,15,33,60,15,24,15,18,24,15,16,16,25,24,73,16,26,38,27,46,47,75,41,24,45,45,45,25,25,29,51,35,23,21,46,35,64,39,52,27,23,22,49,15,18,58,48,35,22,59,72,49,56,19,38,57,35,55,22,26,44,16,57,34,28,15,57,39,22,58,53,39,62,40,52,45,29,27,43,51,26,50,28,20,47,62,32,34,58,39,17,46,15,33];

export function getLevelMaxMoves(levelNum) {
  const n = Math.max(1, Math.min(500, Math.trunc(Number(levelNum) || 1)));
  return LEVEL_MOVES[n - 1] || 25;
}
