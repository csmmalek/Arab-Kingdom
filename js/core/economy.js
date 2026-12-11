// عمليات المتجر المحلية؛ لا تمثل عمليات شراء بمال حقيقي.
export function purchase(player, product, config) {
  const tools = ['hammer', 'arrow', 'cannon', 'shuffle'];
  const price = product === 'bundle'
    ? Math.round(tools.reduce((sum, key) => sum + config.prices[key], 0) * .75)
    : config.prices[product];
  if (![...tools, 'bundle', 'lives'].includes(product) || !Number.isSafeInteger(price) || price < 0) return 'invalid';
  if (!Number.isSafeInteger(player.coins) || player.coins < 0) return 'invalid';
  if (product !== 'lives') {
    for (const key of product === 'bundle' ? tools : [product]) {
      const value = player.boosters?.[key] ?? 0;
      if (!Number.isSafeInteger(value) || value < 0 || value >= Number.MAX_SAFE_INTEGER) return 'invalid';
    }
  }
  if (product === 'lives' && player.lives >= config.maxLives) return 'full';
  if (player.coins < price) return 'funds';
  player.coins -= price;
  if (product === 'lives') { player.lives = config.maxLives; player.lifeAt = 0; }
  else {
    player.boosters ||= {};
    for (const key of product === 'bundle' ? tools : [product]) player.boosters[key] = (player.boosters[key] || 0) + 1;
  }
  return 'ok';
}

export function spendCoins(player, amount) {
  if (!Number.isSafeInteger(amount) || amount < 0 || !Number.isSafeInteger(player.coins) || player.coins < amount) return false;
  player.coins -= amount;
  return true;
}

/** حساب مكافأة الجولة؛ إعادة المرحلة لا تضخم مجموع النجوم. */
export function winReward(previousStars, stars, moves, config) {
  if (![previousStars, stars, moves, config.winCoins].every(Number.isSafeInteger) || previousStars < 0 || previousStars > 3 || stars < 1 || stars > 3 || moves < 0 || config.winCoins < 0) throw new Error('INVALID_REWARD');
  return { stars: Math.max(0, stars - previousStars), coins: previousStars ? Math.min(25, config.winCoins) : config.winCoins + Math.min(moves, 34) * 5 };
}
