// فحص مستقل لقابلية الحل: node tools/winrate.mjs
import { generateLevel } from '../js/core/levels.js';
import { play } from './bot.mjs';
const rows = [];
for (let n = 1; n <= 250; n++) {
  let w = 0, stuck = 0;
  for (let s = 0; s < 30; s++) { const r = play(generateLevel(n), n * 77777 + s); w += r.game.status === 'won'; stuck += !!r.stuck; }
  rows.push({ n, rate: w / 30, stuck });
}
const avg = (a, b) => Math.round(100 * rows.slice(a, b).reduce((x, r) => x + r.rate, 0) / (b - a));
console.log('win% 1-50', avg(0,50), '51-100', avg(50,100), '101-150', avg(100,150), '151-200', avg(150,200), '201-250', avg(200,250));
console.log('lowest', [...rows].sort((a,b)=>a.rate-b.rate).slice(0,6).map(r=>`${r.n}:${Math.round(r.rate*100)}%`).join(' '), 'stuck', rows.reduce((x,r)=>x+r.stuck,0));
