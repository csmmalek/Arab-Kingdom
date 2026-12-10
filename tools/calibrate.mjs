// يولّد جدول الحركات: node tools/calibrate.mjs
import { writeFileSync } from 'node:fs';
import { generateLevel } from '../js/core/levels.js';
import { play } from './bot.mjs';

const table = [], report = [];
for (let n = 1; n <= 250; n++) {
  const level = generateLevel(n);
  const used = [];
  for (let s = 0; s < 60; s++) {
    const r = play(level, n * 1000 + s, 150);
    used.push(r.game.status === 'won' ? r.used : 999);
  }
  used.sort((a, b) => a - b);
  // هدف نسبة فوز اللاعب الآلي: من ~90% في البداية إلى ~65% في النهاية
  const q = n <= 20 ? 0.9 : n <= 100 ? 0.8 : n <= 180 ? 0.7 : 0.65;
  const moves = used[Math.min(59, Math.floor(q * 60))];
  table.push(Math.max(n <= 10 ? 18 : 15, Math.min(75, moves + 2)));
  if (moves > 73) report.push(`${n}:${moves}`);
}
writeFileSync(new URL('../js/core/moves-table.js', import.meta.url), `// مولّد بواسطة tools/calibrate.mjs\nexport const MOVES = ${JSON.stringify(table)};\n`);
console.log('hard (>73 moves):', report.join(' ') || 'none');
console.log('min', Math.min(...table), 'max', Math.max(...table), 'avg', (table.reduce((a, b) => a + b) / 250).toFixed(1));
