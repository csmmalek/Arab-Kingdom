export const CONFIG = {
  name: 'Arab-Kingdom',
  version: '1.0.0',
  maxLives: 5,
  lifeMinutes: 25,
  startCoins: 2000,
  startGems: 50,
  winCoins: 50,
  prices: { hammer: 300, arrow: 400, cannon: 600, shuffle: 200, lives: 900, moves: 700 },
  // شراء العملات بالجواهر (الجواهر = العملة المدفوعة)
  coinPacks: [{ coins: 500, gems: 10 }, { coins: 1500, gems: 25 }, { coins: 4000, gems: 60 }],
  extraSpinGems: 15,
  wheelHours: 4,
  startBoosters: { hammer: 3, arrow: 2, cannon: 2, shuffle: 3 },
  flags: { socialPreview: false, localAccount: false, shop: true, clans: true, leaderboard: true, idleHint: true },
};
