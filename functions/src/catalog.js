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

export const BASE_GEM_PRICE = { gems: 100, usd: 0.99 };
export const DISCOUNT_STEP = 0.1;
const GEM_SIZES = [100, 250, 500, 1000, 2500, 5000];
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
