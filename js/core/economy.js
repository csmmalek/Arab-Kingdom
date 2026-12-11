// عمليات المتجر المحلية؛ لا تمثل عمليات شراء بمال حقيقي.
export function purchase(player, product, config) {
  const tools = ['hammer', 'arrow', 'cannon', 'shuffle'];
  const price = product === 'bundle'
    ? Math.round(tools.reduce((sum, key) => sum + config.prices[key], 0) * .75)
    : config.prices[product];
  if (![...tools, 'bundle', 'lives'].includes(product) || !Number.isFinite(price) || price < 0) return 'invalid';
  if (product === 'lives' && player.lives >= config.maxLives) return 'full';
  if (player.coins < price) return 'funds';
  player.coins -= price;
  if (product === 'lives') { player.lives = config.maxLives; player.lifeAt = 0; }
  else for (const key of product === 'bundle' ? tools : [product]) player.boosters[key] = (player.boosters[key] || 0) + 1;
  return 'ok';
}
