// تنسيق نسخة احتياطية فقط؛ لا يثبت صحة العملات أو نتائج اللعب للخادم.
export function cloudProfile(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('INVALID_PROFILE');
  const integer = (value, min, max) => {
    if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error('INVALID_PROFILE');
    return value;
  };
  if (typeof input.name !== 'string' || !input.name.trim() || input.name.length > 40) throw new Error('INVALID_PROFILE');
  const boosters = {};
  for (const key of ['hammer', 'arrow', 'cannon', 'shuffle']) boosters[key] = integer(input.boosters?.[key], 0, 1000000);
  const extra = {};
  if (input.gems !== undefined) extra.gems = integer(input.gems, 0, 100000000);
  if (input.levelStars !== undefined) {
    if (!input.levelStars || typeof input.levelStars !== 'object' || Array.isArray(input.levelStars)) throw new Error('INVALID_PROFILE');
    extra.levelStars = {};
    for (const [level, stars] of Object.entries(input.levelStars)) {
      if (!/^[1-9][0-9]*$/.test(level) || Number(level) > 250) throw new Error('INVALID_PROFILE');
      extra.levelStars[level] = integer(stars, 1, 3);
    }
  }
  return {
    ...extra,
    name: input.name.trim(), avatar: integer(input.avatar ?? 3, 0, 4),
    level: integer(input.level, 1, 250), stars: integer(input.stars, 0, 10000000),
    coins: integer(input.coins, 0, 100000000), lives: integer(input.lives, 0, 5),
    lifeAt: integer(input.lifeAt, 0, 9999999999999), boosters,
  };
}
