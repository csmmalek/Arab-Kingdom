import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, N } from '../js/core/engine.js';
import { generateLevel, TOTAL_LEVELS } from '../js/core/levels.js';
import { BLOCKERS } from '../js/core/defs.js';

const flat = (extra = {}) => ({ id: 0, seed: 1, moves: 20, colors: ['lion', 'hexagon', 'diamond', 'pearl', 'crown'], voids: [], blockers: [], goals: [{ type: 'lion', count: 999 }], keys: 0, specials: [], ...extra });
// لوحة بلا أي تطابق: نمط ثابت
function board(extra) {
  const g = new Game(flat(extra));
  const cols = g.level.colors;
  for (const c of g.cells) if (c.piece) c.piece = { id: g.nextId++, color: cols[((c.i % N) + 2 * Math.floor(c.i / N)) % 5], special: null };
  return g;
}
const set = (g, r, c, color, special = null) => { Object.assign(g.cells[r * N + c].piece, { color, special }); };

test('كل المراحل الـ500 تُولَّد وفيها حركة صالحة وبلا تطابق جاهز', () => {
  for (let n = 1; n <= TOTAL_LEVELS; n++) {
    const g = new Game(generateLevel(n));
    assert.ok(g.possibleMoves().length > 0, `level ${n}`);
    assert.equal(g.findMatches().length, 0, `level ${n}`);
    assert.ok(g.goals.length > 0 && g.moves >= 15, `level ${n}`);
  }
});

test('أربعة ألوان في أغلب المراحل وخمسة في الأصعب فقط', () => {
  let four = 0, five = 0;
  for (let n = 1; n <= TOTAL_LEVELS; n++) {
    const c = generateLevel(n).colors.length;
    assert.ok(c === 4 || c === 5, `level ${n}`);
    if (c === 4) four++; else five++;
  }
  assert.ok(four > five * 2, `4 colors ${four}, 5 colors ${five}`);
});

test('كل العوائق الستة عشر تظهر ضمن المراحل', () => {
  const seen = new Set();
  for (let n = 1; n <= TOTAL_LEVELS; n++) generateLevel(n).blockers.forEach((b) => seen.add(b.type));
  assert.deepEqual([...seen].sort(), Object.keys(BLOCKERS).filter(t=>!BLOCKERS[t].royal).sort());
});

test('تصنيف الأشكال إلى قطع خاصة', () => {
  const cases = [
    [[[0,0],[0,1],[0,2],[0,3]], 'rocketH'],
    [[[0,0],[1,0],[2,0],[3,0]], 'rocketV'],
    [[[0,0],[0,1],[0,2],[0,3],[0,4]], 'light'],
    [[[0,0],[0,1],[0,2],[1,0],[2,0]], 'tnt'],
    [[[0,0],[0,1],[1,0],[1,1]], 'propeller'],
  ];
  for (const [cells, expected] of cases) {
    const g = board();
    g.cells.forEach((c) => { c.piece.color = `x${c.i}`; });
    cells.forEach(([r, c]) => set(g, r, c, 'lion'));
    assert.equal(g.specialFor(g.findMatches()[0]), expected);
  }
});

test('الصاروخ يمسح صفاً ولا يترك اللوحة بفراغات', () => {
  const g = board();
  set(g, 4, 3, 'lion', 'rocketH');
  assert.ok(g.swap(35, 35));
  assert.ok(g.frames.some((f) => f.fx.some((x) => x.type === 'row' && x.r === 4)));
  assert.ok(g.cells.every((c) => c.piece));
});

test('كل تركيبات الدمج تعمل دون أخطاء', () => {
  const s = ['rocketH', 'rocketV', 'propeller', 'tnt', 'light'];
  for (const a of s) for (const b of [...s, null]) {
    const g = new Game(generateLevel(200));
    const pair = g.possiblePair ?? g.cells.findIndex((c, i) => i % N < 7 && g.movable(c) && g.movable(g.cells[i + 1]));
    g.cells[pair].piece.special = a;
    g.cells[pair + 1].piece.special = b;
    assert.ok(g.swap(pair, pair + 1), `${a}+${b}`);
  }
});

test('الجليد السميك يحتاج ضربتين، والخزنة لا تتأثر بالمطابقة المجاورة', () => {
  const g = board({ blockers: [{ type: 'ice2', r: 5, c: 5 }, { type: 'safe', r: 6, c: 6 }] });
  const ctx = g.newCtx();
  g.hitCell(45, 'match', ctx);
  assert.equal(g.cells[45].over.hp, 1);
  g.hitCell(45, 'match', g.newCtx());
  assert.equal(g.cells[45].over, null);
  g.damageBlocker(g.cells[54].block, 'adj', g.newCtx(), 54);
  assert.equal(g.cells[54].block.hp, 3);
});

test('الانزلاق القطري يملأ الخلية تحت عائق ثابت', () => {
  const g = board({ blockers: [{ type: 'safe', r: 3, c: 3 }] });
  g.cells[4 * N + 3].piece = null;
  g.gravity();
  assert.ok(g.cells[4 * N + 3].piece);
});

test('صينية الجليد تتكسر على ثلاث ضربات وتترك القطعة', () => {
  const g = board({ blockers: [{ type: 'tray', r: 4, c: 4 }] });
  const at = 4 * N + 4;
  for (const hp of [2, 1]) { g.hitCell(at, 'adj', g.newCtx()); assert.equal(g.cells[at].over.hp, hp); assert.ok(g.cells[at].piece); }
  g.hitCell(at, 'adj', g.newCtx());
  assert.equal(g.cells[at].over, null);
  assert.ok(g.cells[at].piece, 'القطعة تبقى بعد كسر الصينية');
  g.hitCell(at, 'match', g.newCtx());
  assert.equal(g.cells[at].piece, null, 'بعدها تُطابق القطعة عادةً');
});

test('مطرقة الجليد لا تستهلك حركة', () => {
  const g = board();
  assert.ok(g.booster('hammer', 20));
  assert.equal(g.moves, 20);
});

test('قطع المساعدة تُضاف على اللوحة دون تجاوز الخلايا الحرة', () => {
  const g = board({ blockers: [{ type: 'safe', r: 3, c: 3 }] });
  const added = g.addSpecials(['rocketH', 'propeller', 'light']);
  assert.equal(added, 3);
  const specials = g.cells.filter((c) => c.piece?.special);
  assert.equal(specials.length, 3);
  assert.equal(new Set(specials.map((c) => c.i)).size, 3);
  assert.ok(!g.cells[3 * N + 3].piece?.special, 'لا تُوضع فوق عائق ثابت');
});
