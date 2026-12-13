// تسجيل مقارنة السلوك الفعلي (قبل/بعد) عبر محاكاة حتمية لمحرك Arab-Kingdom
// التشغيل: node tools/royal-parity-check.mjs
import fs from 'node:fs';
import { Game, N } from '../js/core/engine.js';
import { generateLevel, TOTAL_LEVELS } from '../js/core/levels.js';
import { blockArt, fallDurationForDist, SWAP_MS, CLEAR_MS, TRANSFORM_MS } from '../js/core/board-timing.js';
import { SOUNDS } from '../js/config/sounds.js';

const flat = (extra = {}) => ({
  id: 0,
  seed: 1,
  moves: 20,
  colors: ['lion', 'hexagon', 'diamond', 'pearl', 'crown'],
  voids: [],
  blockers: [],
  goals: [{ type: 'lion', count: 999 }],
  keys: 0,
  specials: [],
  ...extra,
});

function makeBoard(extra) {
  const g = new Game(flat(extra));
  const cols = g.level.colors;
  for (const c of g.cells) {
    if (c.piece) c.piece = { id: g.nextId++, color: cols[((c.i % N) + 2 * Math.floor(c.i / N)) % 5], special: null };
  }
  return g;
}
const set = (g, r, c, color, special = null) => Object.assign(g.cells[r * N + c].piece, { color, special });

const logs = [];

// 1) التبديل الفوري أثناء سقوط أعمدة أخرى + عدم ضياع السحبة عند تفعيل أداة
{
  const g = makeBoard();
  set(g, 5, 0, 'lion'); set(g, 5, 1, 'lion'); set(g, 4, 2, 'lion');
  set(g, 6, 5, 'pearl'); set(g, 6, 6, 'pearl'); set(g, 5, 7, 'pearl');
  g.beginAction(4 * N + 2, 5 * N + 2);
  g.stepCascade(); // clear
  g.stepCascade(); // fall
  set(g, 0, 0, 'crown'); set(g, 0, 1, 'crown'); set(g, 0, 2, 'crown');
  const fallFrame = g.takeFrames().find((f) => f.kind === 'fall');
  const acceptedMidFall = g.beginAction(5 * N + 7, 6 * N + 7);
  const stepAfterSwap = g.stepCascade();
  const clearFrames = g.takeFrames().filter((f) => f.kind === 'clear');
  const untouchedCol0 = [0, 1, 2].every((c) => g.cells[c].piece?.color === 'crown');
  while (g.hasPending()) g.stepCascade();
  logs.push({
    name: 'التبديل الفوري أثناء السقوط (Mid-Fall Swap)',
    observed: `acceptedMidFall=${acceptedMidFall}, fallMovesCols=${[...new Set(fallFrame.meta.moves.map((m) => m.toC))].join(',')}, stepAfterSwap=${stepAfterSwap}, swap2Cleared=${clearFrames[0].fx.some((x) => x.type === 'pop')}, col0PreservedUntilCascade=${untouchedCol0}, closedTurns=${g.turn}`,
  });
}

// 2) تبديل عادية بأداة تصنع أداة جديدة دون ابتلاعها
{
  const g = makeBoard();
  set(g, 5, 0, 'lion'); set(g, 5, 1, 'lion'); set(g, 5, 2, 'diamond', 'tnt');
  set(g, 5, 3, 'lion'); set(g, 5, 4, 'lion'); set(g, 4, 2, 'lion');
  g.swap(4 * N + 2, 5 * N + 2);
  const createdLight = g.frames.some((f) => f.fx.some((x) => x.type === 'create' && x.special === 'light'));
  const survivedBlast = g.cells.some((c) => c.piece?.special === 'light');
  logs.push({
    name: 'تبديل عادية بأداة يصنع أداة جديدة دون ابتلاعها',
    observed: `tnt+5match => createdLight=${createdLight}, survivedBlast=${survivedBlast}`,
  });
}

// 3) دمج Light Ball + أداة يصدر خطوة transform منفصلة قبل clear
{
  const g = makeBoard();
  set(g, 4, 3, 'lion', 'light'); set(g, 4, 4, 'pearl', 'tnt');
  g.beginAction(4 * N + 3, 4 * N + 4);
  g.takeFrames();
  const s1 = g.stepCascade();
  const tf = g.takeFrames();
  const s2 = g.stepCascade();
  const cf = g.takeFrames();
  while (g.hasPending()) g.stepCascade();
  logs.push({
    name: 'دمج Light Ball + TNT (رؤية التحوّل قبل التفجير)',
    observed: `step1=${s1} (fx=${tf[0]?.fx.map((x) => x.type).join(',')}, transformedCells=${tf[0]?.cells.filter((c) => c.piece?.special === 'tnt').length}), step2=${s2} (blasts=${cf[0]?.fx.filter((x) => x.type === 'blast').length})`,
  });
}

// 4) الجاذبية وقراءة تكسّر ice2
{
  const g = makeBoard({ blockers: [{ type: 'ice2', r: 7, c: 0 }] });
  const artBefore = blockArt({ type: 'ice2', hp: g.cells[7 * N].over.hp });
  g.hitCell(7 * N, 'match', g.newCtx());
  const artAfterHit1 = blockArt({ type: 'ice2', hp: g.cells[7 * N].over.hp });
  g.hitCell(7 * N, 'match', g.newCtx());
  logs.push({
    name: 'سقوط متدرج وتكسّر مقروء للعوائق',
    observed: `fallDuration(1..7)=${[1, 2, 4, 7].map((d) => `${d}:${fallDurationForDist(d)}ms`).join(' ')}, timings(swap/clear/transform)=${SWAP_MS}/${CLEAR_MS}/${TRANSFORM_MS}ms, ice2Art(hp2->hp1->broken)=${artBefore} -> ${artAfterHit1} -> ${g.cells[7 * N].over}`,
  });
}

// 5) الصوت الخارجي المرخّص (0% Oscillator)
{
  const soundSrc = fs.readFileSync(new URL('../js/ui/sound.js', import.meta.url), 'utf8');
  logs.push({
    name: 'أصوات خارجية مرخّصة (بدون توليد)',
    observed: `hasCreateOscillator=${soundSrc.includes('createOscillator')}, hasTonesTable=${soundSrc.includes('TONES')}, externalSfxCount=${Object.keys(SOUNDS).length - 1}, localMusic=${SOUNDS.music}`,
  });
}

// 6) تدرّج الصعوبة عبر 500 مرحلة
{
  const tiers = { normal: 0, hard: 0, super: 0 };
  for (let n = 1; n <= TOTAL_LEVELS; n++) tiers[generateLevel(n).tier]++;
  logs.push({
    name: 'تدرّج الصعوبة عبر 500 مرحلة',
    observed: `tiers=${JSON.stringify(tiers)}, level1(colors=${generateLevel(1).colors.length},tier=${generateLevel(1).tier}), level25(tier=${generateLevel(25).tier}), level80(colors=${generateLevel(80).colors.length},tier=${generateLevel(80).tier})`,
  });
}

const out = [
  '# سجل مقارنة السلوك المُتحقَّق منه — Arab-Kingdom',
  '',
  `تاريخ التسجيل: ${new Date().toISOString()}`,
  '',
  '| المحور | الملاحظة قبل الإصلاح (من فحص الشيفرة) | السلوك المسجّل بعد الإصلاح (مُتحقَّق منه بالتنفيذ) |',
  '|---|---|---|',
  `| التبديل الفوري أثناء السقوط | نقر أداة/معزز أثناء \`resolveSwap\` كان يسقط \`pendingSwaps\`؛ وتبديل أثناء \`cascade\` يفحص اللوحة كاملة؛ و\`flushFrames\` يقتطع الانتظار عند \`280ms\`. | ${logs[0].observed} |`,
  `| تبديل عادية بأداة | \`combo\` كانت تفحص اللوحة كاملة لا خلايا السحبة. | ${logs[1].observed} |`,
  `| دمج Light Ball + أداة | لقطتا \`transform\` و\`clear\` كانتا تصدران معاً فتُمحى القطع قبل رؤية التحوّل. | ${logs[2].observed} |`,
  `| السقوط وتكسير العوائق | منحنى السقوط كان يتباطأ في نهايته، و\`ice2\` كان يظل بصورة واحدة عند \`hp=1\`. | ${logs[3].observed} |`,
  `| الأصوات المرخّصة | غياب تمييز نبرة المروحة والشعاع الضوئي والسحبة المرفوضة. | ${logs[4].observed} |`,
  `| تدرّج الصعوبة | غياب وسم \`tier\` واضح للمراحل الصعبة والملكية رغم وجود التدرّج العددي. | ${logs[5].observed} |`,
  '',
].join('\n');

fs.writeFileSync(new URL('../docs/behavior-comparison-log.md', import.meta.url), out);
console.log(out);
