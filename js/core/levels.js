import {royalLayout} from './royal-obstacles.js';
// مولّد المراحل 1..500 (حتمي: نفس الرقم يعطي نفس المرحلة)
import { BLOCKERS, COLORS } from './defs.js';
import { makeRng } from './rng.js';
import { MOVES } from './moves-table.js';

export const TOTAL_LEVELS = 500;

// مراجعة مسح 30 بذرة: تخفيف تكدس العوائق الثقيلة، لا إعطاء 50–75 حركة.
const BALANCE_CAPS = {
  153: { safe: 3, shield: 3, gate: 3 },
  201: { stone: 6, giant: 1, trap: 3 },
  208: { snow: 6, glaze: 2, crystal: 3 },
  212: { candle: 3, trap: 3, shield: 3 },
  216: { trap: 3, armored: 3, crystal: 3 },
};

// بداية تعليمية قصيرة ثم ضغط أكبر، بلا مراحل ذات 50–75 حركة.
export function moveBudget(n) {
  const base = MOVES[n - 1] || 25;
  return n <= 5 ? Math.min(base, 18) : Math.max(15, Math.min(34, Math.floor(base * (n <= 20 ? .94 : .86))));
}

const SHAPES = [
  [],
  [[0,0],[0,7],[7,0],[7,7]],
  [[0,0],[0,1],[1,0],[0,6],[0,7],[1,7],[6,0],[7,0],[7,1],[7,6],[7,7],[6,7]],
  [[0,3],[0,4],[7,3],[7,4]],
  [[3,0],[4,0],[3,7],[4,7]],
  [[0,0],[0,7]],
];

export function generateLevel(n, override, ruleset=1) {
  n = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(n) || 1));
  const rng = makeRng(n * 7919 + 13);
  // 4 ألوان أساسية في أغلب المراحل، والخامس يظهر في المراحل الأصعب فقط
  const five = n >= 420 || (n >= 80 && n % 10 === 0);
  const colors = COLORS.slice(0, five ? 5 : 4);
  const voids = n <= 5 ? [] : SHAPES[rng.int(SHAPES.length)];
  const used = new Set(voids.map(([r, c]) => `${r},${c}`));
  const blockers = [];

  const types = Object.keys(BLOCKERS).filter((t) => BLOCKERS[t].from <= n);
  // العائق الجديد يظهر دائماً في أولى مراحله، ثم يختلط بالقديم
  const fresh = [...types].reverse().find((t) => n - BLOCKERS[t].from < 5);
  const mix = n < 40 ? 1 : n < 120 ? 2 : n < 270 ? 2 + rng.int(2) : 3;
  const chosen = fresh ? [fresh] : [];
  for (const t of rng.shuffle([...types])) {
    if (chosen.length >= mix) break;
    if (!chosen.includes(t)) chosen.push(t);
  }
  if (n <= 2) chosen.length = 0;

  const ramp = Math.min(1, n / 350);
  const take = (r, c) => { used.add(`${r},${c}`); };
  const free = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8 && !used.has(`${r},${c}`);

  for (const type of chosen) {
    const def = BLOCKERS[type];
    if (type === 'giant') {
      for (const c of (rng() < ramp - 0.5 && BALANCE_CAPS[n]?.giant !== 1 ? [1, 5] : [3])) {
        const r = 4;
        if ([[r,c],[r,c+1],[r+1,c],[r+1,c+1]].every(([y,x]) => free(y,x))) {
          [[r,c],[r,c+1],[r+1,c],[r+1,c+1]].forEach(([y,x]) => take(y,x));
          blockers.push({ type, r, c });
        }
      }
      continue;
    }
    let count = Math.round((def.kind === 'over' ? 8 : 5) + ramp * 6);
    if (def.hp >= 3 || def.dmg === 'blast') count = Math.round(3 + ramp * 3);
    if (type === 'glaze' || type === 'royallock') count = 4;
    if (type === 'node') count = 2;
    if (type === 'tray') count = 2 + Math.round(ramp * 2); // 2..4 صواني فقط: كل واحدة 3 ضربات
    if(BALANCE_CAPS[n]?.[type]) count=Math.min(count,BALANCE_CAPS[n][type]);
    // توزيع متناظر في النصف السفلي؛ لا نغلق الصف العلوي حتى تبقى القطع تتساقط
    const spots = [];
    for (let r = 2; r < 8; r++) for (let c = 0; c < 4; c++) spots.push([r, c]);
    rng.shuffle(spots);
    spots.sort((a, b) => (def.kind === 'solid' ? b[0] - a[0] + (rng() - 0.5) * 3 : 0));
    let placed = 0;
    for (const [r, c] of spots) {
      if (placed >= count) break;
      for (const x of [c, 7 - c]) {
        if (placed >= count || !free(r, x)) continue;
        take(r, x); blockers.push({ type, r, c: x }); placed++;
      }
    }
  }

  const keys = blockers.some((b) => b.type === 'royallock') ? 3 : 0;
  const counts = {};
  for (const b of blockers) counts[b.type] = (counts[b.type] || 0) + 1;
  const goals = Object.keys(counts).filter((t) => t !== 'royallock').map((t) => ({ type: t, count: counts[t] })).slice(0, 3);
  if (keys) goals.push({ type: 'key', count: keys });
  const gemGoals = goals.length === 0 ? 2 : goals.length < 2 ? 1 : 0;
  for (const color of rng.shuffle([...colors]).slice(0, gemGoals)) {
    goals.push({ type: color, count: 12 + Math.min(18, Math.floor(n / 4)) });
  }

  // قطع خاصة جاهزة أحياناً
  const specials = [];
  if (n > 12 && n % 10 === 0) specials.push({ type: 'tnt', r: 1, c: 3 });
  if (n > 30 && n % 25 === 0) specials.push({ type: 'light', r: 1, c: 4 });

  const result = { id: n, seed: n * 104729, moves: moveBudget(n), colors, voids, blockers, goals, keys, specials, ...(override || {}) };
  return ruleset===2?{...royalLayout(result),...(override||{})}:result;
}
