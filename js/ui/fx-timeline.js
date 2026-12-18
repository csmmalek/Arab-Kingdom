// توقيت مرئي مستقل عن المحاكاة؛ جميع القيم بالمللي ثانية.
export const FX_TIME = { charge: 180, rocketStep: 100, flight: 1200, blastStep: 50, zap: 380, zapStep: 100, zapHold: 180, novaCharge: 1050, novaStep: 22 };
export const zapTargets = f => [...new Set(f.to)].filter(cell => cell !== f.from);
export const zapStepFor=f=>Math.min(FX_TIME.zapStep,1500/Math.max(1,zapTargets(f).length));
export const zapRelease = f => FX_TIME.charge + zapTargets(f).length * zapStepFor(f) + FX_TIME.zapHold;
// Each target gets one travelling electrical pulse; no persistent tether.
export const zapArrival=(index,f=null)=>FX_TIME.charge+(index+1)*(f?zapStepFor(f):FX_TIME.zapStep);
export function zapPulse(f,elapsed){
 const targets=zapTargets(f),age=elapsed-FX_TIME.charge,step=zapStepFor(f),index=Math.floor(age/step);
 if(age<0||index>=targets.length)return null;
 const t=(age%step)/step;
 return {target:targets[index],index,reach:Math.min(1,t/.75),opacity:t<=.75?1:Math.max(0,(1-t)/.25)};
}
const distance = (a, b, n) => Math.hypot(a % n - b % n, Math.floor(a / n) - Math.floor(b / n));
export function impactDelay(f, cell, n = 8) {
  const origin = f.from ?? f.cell;
  if (f.type === 'row' && Math.floor(cell / n) === f.r)
    return FX_TIME.charge + Math.abs(cell % n - (origin === undefined ? Math.floor((n - 1) / 2) : origin % n)) * FX_TIME.rocketStep;
  if (f.type === 'col' && cell % n === f.c)
    return FX_TIME.charge + Math.abs(Math.floor(cell / n) - (origin === undefined ? Math.floor((n - 1) / 2) : Math.floor(origin / n))) * FX_TIME.rocketStep;
  if (f.type === 'blast' && Math.max(Math.abs(f.cell % n - cell % n), Math.abs(Math.floor(f.cell / n) - Math.floor(cell / n))) <= f.radius)
    return (f.radius >= n ? FX_TIME.novaCharge : FX_TIME.charge) + distance(f.cell, cell, n) * (f.radius >= n ? FX_TIME.novaStep : FX_TIME.blastStep);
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
  for (const job of scheduled) if (job.fx.type === 'fly') {
    const carried = scheduled.find(other => other !== job && other.start >= job.start + FX_TIME.flight &&
      (other.fx.cell ?? other.fx.from) === job.fx.to && ['blast','row','col'].includes(other.fx.type));
    job.carry = carried ? (carried.fx.type === 'blast' ? 'tnt' : carried.fx.type === 'row' ? 'rocketH' : 'rocketV') : null;
  }
  return { scheduled, hits, impacts, duration: Math.max(0, ...hits.values()) };
}
