// مسح استدلالي لا يمثل نسبة فوز البشر: node tools/balance-audit.mjs [seeds=3] [last=250]
import { writeFileSync, mkdirSync } from 'node:fs';
import { generateLevel } from '../js/core/levels.js';
import { play } from './bot.mjs';
const seeds = Math.min(100, Math.max(1, Number(process.argv[2]) || 3));
const last = Math.min(250, Math.max(1, Number(process.argv[3]) || 250));
const only = process.argv[4] ? new Set(process.argv[4].split(',').map(Number)) : null;
const rows = [];
for (let n = 1; n <= last; n++) {
  if (only && !only.has(n)) continue;
  const level = generateLevel(n); let wins = 0, stuck = 0;
  for (let seed = 0; seed < seeds; seed++) {
    const result = play(level, n * 77777 + seed); wins += result.game.status === 'won'; stuck += !!result.stuck;
  }
  rows.push({ level: n, moves: level.moves, seeds, wins, stuck, review: wins === 0 ? 'needs-review-not-proof-of-impossibility' : 'sample-win' });
}
mkdirSync('.arena', { recursive: true });
writeFileSync(`.arena/balance-report-${seeds}${only ? '-focused' : ''}.json`, JSON.stringify({ note: 'Heuristic bot sample, not human win probability', rows }, null, 2));
console.log(JSON.stringify({ stages: rows.length, seeds, zeroWinStages: rows.filter(r => !r.wins).map(r => r.level), stuck: rows.reduce((sum, r) => sum + r.stuck, 0) }));
