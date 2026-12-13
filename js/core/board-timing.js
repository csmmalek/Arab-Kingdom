// قواعد التوقيت والتمثيل البصري للوحة (منطق خالص قابل للاختبار بلا DOM)
import { BLOCKERS } from './defs.js';

export const SPECIAL_ART = {
  rocketH: 'match3_gems/rocket',
  rocketV: 'match3_gems/rocket',
  propeller: 'boosters/propeller',
  tnt: 'boosters/tnt',
  light: 'match3_gems/lightball',
};

export const BLOCK_ART = {
  ice1: 'match3_gems/ice1',
  ice2: 'match3_gems/ice2',
  snow: 'hud_elements/snow',
};

export const SWAP_MS = 145;
export const CLEAR_MS = 185;
export const TRANSFORM_MS = 280;
export const SHUFFLE_MS = 420;

export const artForBlocker = (type) => BLOCK_ART[type] || `blockers/${type}`;

export function blockArt(b) {
  if (b.type === 'tray') return `blockers/tray${Math.max(1, Math.min(3, b.hp))}`;
  if (b.type === 'ice2' && b.hp <= 1) return 'match3_gems/ice1';
  return artForBlocker(b.type);
}

export function goalArt(type) {
  if (type === 'key') return 'blockers/key';
  if (type === 'tray') return 'blockers/tray3';
  return BLOCKERS[type] ? artForBlocker(type) : `match3_gems/${type}`;
}

export function fallDurationForDist(dist) {
  return Math.round(85 + Math.sqrt(Math.max(1, dist)) * 75);
}
