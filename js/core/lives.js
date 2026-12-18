// حساب القلوب دون DOM أو تخزين أو حلقة زمنية متكررة.
export function calculateLives(player, config, now = Date.now()) {
  const max = Number.isSafeInteger(config.maxLives) && config.maxLives > 0 && config.maxLives <= 99 ? config.maxLives : 5;
  const minutes = Number.isFinite(config.lifeMinutes) && config.lifeMinutes >= 1 ? config.lifeMinutes : 25;
  const step = minutes * 60000;
  let lives = Number.isSafeInteger(player.lives) ? Math.max(0, Math.min(max, player.lives)) : max;
  let lifeAt = Number.isFinite(player.lifeAt) && player.lifeAt > 0 ? player.lifeAt : 0;
  if (lives >= max) return { lives: max, lifeAt: 0, timer: null };
  if (!lifeAt) lifeAt = now + step;
  if (now >= lifeAt) {
    const earned = Math.min(max - lives, Math.floor((now - lifeAt) / step) + 1);
    lives += earned; lifeAt += earned * step;
  }
  if (lives >= max) return { lives: max, lifeAt: 0, timer: null };
  const seconds = Math.max(0, Math.ceil((lifeAt - now) / 1000));
  return { lives, lifeAt, timer: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` };
}
