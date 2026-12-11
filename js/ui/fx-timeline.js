// توقيت مرئي مستقل عن المحاكاة؛ جميع القيم بالمللي ثانية.
export const FX_TIME = { charge: 130, rocket: 360, flight: 660, blast: 340, zap: 320 };
const distance = (a, b, n) => Math.hypot(a % n - b % n, Math.floor(a / n) - Math.floor(b / n));
export function impactDelay(f, cell, n = 8) {
  const origin = f.from ?? f.cell;
  if (f.type === 'row' && Math.floor(cell / n) === f.r)
    return 130 + Math.abs(cell % n - (origin === undefined ? 3.5 : origin % n)) * 46;
  if (f.type === 'col' && cell % n === f.c)
    return 130 + Math.abs(Math.floor(cell / n) - (origin === undefined ? 3.5 : Math.floor(origin / n))) * 46;
  if (f.type === 'blast' && Math.max(Math.abs(f.cell % n - cell % n), Math.abs(Math.floor(f.cell / n) - Math.floor(cell / n))) <= f.radius)
    return 130 + distance(f.cell, cell, n) * 34;
  if (f.type === 'fly' && cell === f.to) return 660;
  if (f.type === 'zap' && f.to.includes(cell)) return 280 + distance(f.from, cell, n) * 12;
  return null;
}
export function planEffects(effects, n = 8) {
  const scheduled = [], hits = new Map();
  for (const fx of effects) {
    if (!['row', 'col', 'blast', 'fly', 'zap', 'create'].includes(fx.type)) continue;
    const source = fx.from ?? fx.cell;
    // تفعيل المساعدة المتسلسلة عند وصول الضربة السابقة إليها.
    const start = source === undefined ? 0 : (hits.get(source) ?? 0);
    scheduled.push({ fx, start });
    for (let i = 0; i < n * n; i++) {
      const delay = impactDelay(fx, i, n);
      if (delay !== null) hits.set(i, Math.min(hits.get(i) ?? Infinity, start + delay));
    }
  }
  return { scheduled, hits, duration: Math.max(0, ...hits.values()) };
}
