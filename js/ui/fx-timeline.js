// توقيت مرئي مستقل عن المحاكاة؛ جميع القيم بالمللي ثانية.
export const FX_TIME = { charge: 180, rocketStep: 100, flight: 1200, blastStep: 50, zap: 380, zapStep: 100, zapHold: 180 };
export const zapTargets = f => [...new Set(f.to)].filter(cell => cell !== f.from);
export const zapRelease = f => FX_TIME.charge + zapTargets(f).length * FX_TIME.zapStep + FX_TIME.zapHold;
const distance = (a, b, n) => Math.hypot(a % n - b % n, Math.floor(a / n) - Math.floor(b / n));
export function impactDelay(f, cell, n = 8) {
  const origin = f.from ?? f.cell;
  if (f.type === 'row' && Math.floor(cell / n) === f.r)
    return FX_TIME.charge + Math.abs(cell % n - (origin === undefined ? Math.floor((n - 1) / 2) : origin % n)) * FX_TIME.rocketStep;
  if (f.type === 'col' && cell % n === f.c)
    return FX_TIME.charge + Math.abs(Math.floor(cell / n) - (origin === undefined ? Math.floor((n - 1) / 2) : Math.floor(origin / n))) * FX_TIME.rocketStep;
  if (f.type === 'blast' && Math.max(Math.abs(f.cell % n - cell % n), Math.abs(Math.floor(f.cell / n) - Math.floor(cell / n))) <= f.radius)
    return FX_TIME.charge + distance(f.cell, cell, n) * FX_TIME.blastStep;
  if (f.type === 'fly' && cell === f.to) return FX_TIME.flight;
  if (f.type === 'zap' && (cell === f.from || f.to.includes(cell))) return zapRelease(f);
  return null;
}
export function planEffects(effects, n = 8) {
  const scheduled = [], hits = new Map(), impacts = new Map(), activations = new Map();
  for (const fx of effects) {
    if (!['row', 'col', 'blast', 'fly', 'zap', 'create'].includes(fx.type)) continue;
    const source = fx.from ?? fx.cell;
    // تفعيل المساعدة المتسلسلة عند وصول الضربة السابقة إليها.
    const start = source === undefined ? 0 : (activations.get(source) ?? hits.get(source) ?? 0);
    if (source !== undefined) activations.set(source, start);
    scheduled.push({ fx, start });
    for (let i = 0; i < n * n; i++) {
      const delay = impactDelay(fx, i, n);
      if (delay !== null && start + delay < (hits.get(i) ?? Infinity)) {
        hits.set(i, start + delay);
        impacts.set(i, fx);
      }
    }
  }
  return { scheduled, hits, impacts, duration: Math.max(0, ...hits.values()) };
}
