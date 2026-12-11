// فحص مستقل لقابلية الحل: node tools/winrate.mjs
import { generateLevel, TOTAL_LEVELS } from '../js/core/levels.js';
import { play } from './bot.mjs';
const N = TOTAL_LEVELS, RUNS = 30;
const rows = [];
for (let n = 1; n <= N; n++) {
  let w = 0, stuck = 0;
  for (let s = 0; s < RUNS; s++) { const r = play(generateLevel(n), n * 77777 + s); w += r.game.status === 'won'; stuck += !!r.stuck; }
  rows.push({ n, rate: w / RUNS, stuck });
}
const avg = (a, b) => Math.round(100 * rows.slice(a, b).reduce((x, r) => x + r.rate, 0) / (b - a));
const bands = [];
for (let i = 0; i < N; i += 100) bands.push(`${i + 1}-${i + 100} ${avg(i, i + 100)}`);
console.log('win%', bands.join(' '));
console.log('lowest', [...rows].sort((a, b) => a.rate - b.rate).slice(0, 8).map((r) => `${r.n}:${Math.round(r.rate * 100)}%`).join(' '), 'stuck', rows.reduce((x, r) => x + r.stuck, 0));
