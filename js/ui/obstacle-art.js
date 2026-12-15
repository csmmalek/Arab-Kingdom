import {ROYAL_OBSTACLES} from '../core/royal-obstacles.js';
// حالات مقصوصة من مرجع المستخدم؛ الحالة 2 للحطام فقط، لا تستخدم لعائق حي.
const families = {
  ice1: 'ice', ice2: 'ice', armored: 'metal', safe: 'metal', shield: 'metal',
  giant: 'stone', stone: 'stone', chain: 'chain', crate: 'crate', crystal: 'crystal',
  gate: 'portal', portal: 'portal', trap: 'candle', candle: 'candle',
  royallock: 'seal', seal: 'seal', powder: 'powder',
};
export function obstacleFamily(type) { return families[type] || null; }
export function obstacleLook(type, hp = 1, max = hp, destroyed = false) {
  const royal=ROYAL_OBSTACLES[type];if(royal){if(arguments.length<2){hp=royal.stages-1;max=hp;}const stage=destroyed?royal.stages-1:Math.max(0,Math.min(royal.stages-2,(Number.isFinite(max)?max:royal.stages-1)-hp));return `blockers/royal/${type}-${stage}.webp`;}
  const family = obstacleFamily(type);
  if (!family) return null;
  const state = destroyed ? 2 : hp < max ? 1 : 0;
  return `blockers/atlas/${family}-${state}.webp`;
}
export const OBSTACLE_ASSETS = [...Object.entries(ROYAL_OBSTACLES).flatMap(([type,d])=>Array.from({length:d.stages},(_,i)=>`assets/blockers/royal/${type}-${i}.webp`)),...[...new Set(Object.values(families))].flatMap(family=>[0,1,2].map(state=>`assets/blockers/atlas/${family}-${state}.webp`))];
