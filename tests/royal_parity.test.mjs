// Reconciled during PR #1 merge: retain session rocket orientation, local licensed audio,
// destroyed/HP crack payload, and expanded blocker progression instead of obsolete main assumptions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Game, N } from '../js/core/engine.js';
import { generateLevel, TOTAL_LEVELS } from '../js/core/levels.js';
import { BLOCKERS } from '../js/core/defs.js';
import { SOUNDS } from '../js/config/sounds.js';
import { blockArt, fallDurationForDist, SWAP_MS, CLEAR_MS, TRANSFORM_MS } from '../js/core/board-timing.js';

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

function board(extra) {
  const g = new Game(flat(extra));
  const cols = g.level.colors;
  for (const c of g.cells) {
    if (c.piece) c.piece = { id: g.nextId++, color: cols[((c.i % N) + 2 * Math.floor(c.i / N)) % 5], special: null };
  }
  return g;
}

const set = (g, r, c, color, special = null) => {
  Object.assign(g.cells[r * N + c].piece, { color, special });
};

test('1. التبديل الفوري أثناء سقوط قطع أخرى (بلا تأجيل للسحبة أو تجميد كامل للوحة)', () => {
  const g = board();
  // تطابق أول في العمودين 0..2
  set(g, 5, 0, 'lion'); set(g, 5, 1, 'lion'); set(g, 4, 2, 'lion');
  // تطابق ثانٍ مستقل في العمودين 5..7
  set(g, 6, 5, 'pearl'); set(g, 6, 6, 'pearl'); set(g, 5, 7, 'pearl');

  // السحبة الأولى تبدأ فوراً
  assert.equal(g.beginAction(4 * N + 2, 5 * N + 2), true);
  assert.equal(g.moves, 19);
  assert.equal(g.stepCascade(), 'clear');
  assert.equal(g.stepCascade(), 'fall');

  // أثناء بقاء الشلال الأول نشطاً في مرحلة السقوط، نقوم بالسحبة الثانية فوراً في الأعمدة الساكنة
  assert.equal(g.hasPending(), true);
  const fallFrame = g.takeFrames().find((f) => f.kind === 'fall');
  assert.ok(fallFrame?.meta?.moves?.length > 0, 'يسجّل المحرك حركات السقوط الفردية');
  assert.ok(fallFrame.meta.moves.every((m) => m.toC <= 2), 'الأعمدة 5..7 ساكنة تماماً بلا سقوط');

  assert.equal(g.beginAction(5 * N + 7, 6 * N + 7), true, 'تُقبل السحبة الثانية فوراً أثناء سقوط أعمدة أخرى');
  assert.equal(g.moves, 18, 'تُحتسب الحركة فوراً دون تأجيل');
  const swapFrames = g.takeFrames().filter((f) => f.kind === 'swap');
  assert.equal(swapFrames.length, 1, 'تصدر لقطة swap فورية للسحبة الثانية');

  while (g.hasPending()) g.stepCascade();
  assert.equal(g.hasPending(), false);
  assert.equal(g.turn, 2, 'يُغلق الدورين بعد تسوية الشلالين المتزامنين');
  assert.ok(g.cells.every((c) => c.piece), 'لا تبقى فراغات بعد انتهاء الشلالين');
});

test('2. تبديل أداة خاصة (TNT / Propeller / Rocket) بقطعة عادية يصنع الأداة الجديدة دون ابتلاعها', () => {
  // أ) TNT + قطعة عادية تكوّن صفاً من 5 -> تُصنع Light Ball ولا يبتلعها انفجار TNT
  {
    const g = board();
    set(g, 5, 0, 'lion');
    set(g, 5, 1, 'lion');
    set(g, 5, 2, 'diamond', 'tnt');
    set(g, 5, 3, 'lion');
    set(g, 5, 4, 'lion');
    set(g, 4, 2, 'lion');
    assert.equal(g.swap(4 * N + 2, 5 * N + 2), true);
    const createdLight = g.frames.some((f) => f.fx.some((x) => x.type === 'create' && x.special === 'light'));
    assert.equal(createdLight, true, 'يجب إنشاء Light Ball عند تبديل TNT بقطعة تكوّن 5-match');
    assert.ok(g.cells.some((c) => c.piece?.special === 'light'), 'يجب أن تبقى Light Ball محفوظة بعد انفجار TNT في نفس الموجة');
  }

  // ب) Propeller + قطعة عادية تكوّن 4-match أفقي -> يُنشأ rocketH ويطير المروحي دون ابتلاعه
  {
    const g = board();
    set(g, 6, 1, 'crown');
    set(g, 6, 2, 'crown');
    set(g, 6, 3, 'pearl', 'propeller');
    set(g, 6, 4, 'crown');
    set(g, 5, 3, 'crown');
    assert.equal(g.swap(5 * N + 3, 6 * N + 3), true);
    assert.ok(g.frames.some((f) => f.fx.some((x) => x.type === 'create' && x.special === 'rocketH')));
    assert.ok(g.frames.some((f) => f.fx.some((x) => x.type === 'fly')));
    assert.ok(g.cells.some((c) => c.piece?.special === 'rocketH'), 'الصاروخ المصنوع حديثاً يبقى على اللوحة');
  }

  // ج) RocketH + قطعة عادية تكوّن شكل T/L -> يُنشأ TNT في الصف نفسه ولا يبتلعه مسح الصاروخ
  {
    const g = board();
    set(g, 4, 1, 'hexagon');
    set(g, 4, 2, 'hexagon');
    set(g, 4, 3, 'pearl', 'rocketH');
    set(g, 2, 3, 'hexagon');
    set(g, 3, 3, 'hexagon');
    set(g, 5, 3, 'hexagon');
    assert.equal(g.swap(5 * N + 3, 4 * N + 3), true);
    assert.ok(g.frames.some((f) => f.fx.some((x) => x.type === 'create' && x.special === 'tnt')));
    assert.ok(g.cells.some((c) => c.piece?.special === 'tnt'), 'TNT المصنوع لا يُبتلع عند انفجار RocketH');
  }
});

test('3. تبديل Light Ball بقطعة عادية: يحافظ على الأداة الجديدة ولا ينهار عند تطابق 3 عادي', () => {
  // أ) 3-match عادي مع Light Ball لا ينهار (لا خطأ null) ويمسح اللون
  {
    const g = board();
    set(g, 5, 0, 'lion');
    set(g, 5, 1, 'lion');
    set(g, 5, 2, 'diamond', 'light');
    set(g, 4, 2, 'lion');
    assert.equal(g.swap(4 * N + 2, 5 * N + 2), true);
    assert.ok(g.frames.some((f) => f.fx.some((x) => x.type === 'zap' && x.color === 'lion')));
  }

  // ب) 4-match مع Light Ball يصنع rocketH ويصعق باقي اللون دون تدمير الصاروخ المصنوع
  {
    const g = board();
    set(g, 5, 0, 'lion');
    set(g, 5, 1, 'lion');
    set(g, 5, 2, 'diamond', 'light');
    set(g, 5, 3, 'lion');
    set(g, 4, 2, 'lion');
    assert.equal(g.swap(4 * N + 2, 5 * N + 2), true);
    assert.ok(g.cells.some((c) => c.piece?.special === 'rocketH'));
  }
});

test('4. أولوية تكوين الأدوات واتجاه الصاروخ الموافق للمطابقة', () => {
  // تداخل 5 في صف + عمود من 3 -> light له الأولوية على tnt
  const g1 = board();
  g1.cells.forEach((c) => { c.piece.color = `u${c.i}`; });
  for (let c = 0; c < 5; c++) set(g1, 3, c, 'lion');
  set(g1, 1, 2, 'lion'); set(g1, 2, 2, 'lion');
  assert.equal(g1.specialFor(g1.findMatches()[0]), 'light');

  // 2x2 + ذيل واحد فقط (دون خط أفقي من 3) -> يظل propeller
  const g2 = board();
  g2.cells.forEach((c) => { c.piece.color = `u${c.i}`; });
  [[2,2],[2,3],[3,2],[3,3],[4,2]].forEach(([r, c]) => set(g2, r, c, 'diamond'));
  assert.equal(g2.specialFor(g2.findMatches()[0]), 'propeller');

  // 2x2 متداخل مع تقاطع أفقي 3 + عمودي 3 (شكل T/L كامل) -> tnt له الأولوية على propeller
  const g3 = board();
  g3.cells.forEach((c) => { c.piece.color = `u${c.i}`; });
  [[2,2],[2,3],[2,4],[3,2],[3,3],[4,2]].forEach(([r, c]) => set(g3, r, c, 'diamond'));
  assert.equal(g3.specialFor(g3.findMatches()[0]), 'tnt');
});

test('5. بيانات السقوط المتدرج وتكسير العوائق (crack / broken) واضحة ومقروءة', () => {
  const g = board({ blockers: [{ type: 'ice2', r: 7, c: 0 }] });
  set(g, 0, 2, 'lion'); set(g, 1, 2, 'lion'); set(g, 2, 2, 'lion');
  // عند مسح عمود 2 صف 0..2، تتولد 3 قطع جديدة فوق العمود 2 بإحداثيات -3, -2, -1 حتى لا تتراكب
  const ctx = g.newCtx();
  g.resolveMatches(g.findMatches(), [], ctx);
  const moves = g.gravity();
  const spawned = moves.filter((m) => m.spawned && m.toC === 2).sort((a, b) => a.toR - b.toR);
  assert.deepEqual(spawned.map((m) => m.fromR), [-3, -2, -1]);

  // العائق ذو 2 HP يرسل broken=false ثم broken=true عند الكسر النهائي
  const c1 = g.newCtx();
  g.hitCell(7 * N + 0, 'match', c1);
  assert.equal(c1.fx[0].destroyed, false);
  const c2 = g.newCtx();
  g.hitCell(7 * N + 0, 'match', c2);
  assert.equal(c2.fx[0].destroyed, true);
});

test('6. الصوت يعتمد على ملفات مرخّصة محلية دون أي توليد Oscillator', () => {
  const src = fs.readFileSync(new URL('../js/ui/sound.js', import.meta.url), 'utf8');
  assert.equal(src.includes('createOscillator'), false, 'ممنوع وجود أصوات مولّدة عبر Oscillator');
  assert.equal(src.includes('TONES'), false, 'ممنوع وجود جدول نغمات مولّدة');
  assert.equal(src.includes('decodeAudioData'), true, 'يفك تشفير الملفات الخارجية المرخّصة عبر WebAudio');

  for (const key of ['click', 'swap', 'match', 'create', 'rocket', 'blast', 'crack', 'shatter', 'win', 'lose']) {
    assert.ok(SOUNDS[key].startsWith('assets/'));
    assert.ok(fs.existsSync(SOUNDS[key]));
  }
  assert.equal(SOUNDS.music, 'assets/audio/Winter_season.mp3');
});

test('7. تدرّج الصعوبة عبر 500 مرحلة متصاعد ومنضبط دون مستويات مسدودة', () => {
  let earlyBlockers = 0, lateBlockers = 0;
  for (let n = 1; n <= 20; n++) {
    const L = generateLevel(n);
    assert.equal(L.colors.length, 4, `المرحلة ${n} تبقى 4 ألوان في البداية`);
    earlyBlockers += L.blockers.length;
  }
  for (let n = 351; n <= TOTAL_LEVELS; n++) {
    const L = generateLevel(n);
    lateBlockers += L.blockers.length;
  }
  assert.ok(lateBlockers / 150 > earlyBlockers / 20, 'متوسط العوائق يرتفع بوضوح في المراحل المتقدمة');
  const fromLevels = Object.values(BLOCKERS).map((b) => b.from);
  assert.equal(fromLevels[0], 1);
  assert.ok(Math.max(...fromLevels) <= TOTAL_LEVELS + 1);
  // Session progression has no legacy main-only tier field. Validate playable move budgets.
  for (const n of [1,25,80,TOTAL_LEVELS]) assert.ok(generateLevel(n).moves > 0);
});

test('8. عدم إسقاط التبديل المعلّق عند تفعيل أداة خاصة بنقرة أو معزز أثناء الشلال', () => {
  const g = board();
  // سحبة 1: تطابق في الصف 5 (أعمدة 0..2)
  set(g, 5, 0, 'lion'); set(g, 5, 1, 'lion'); set(g, 4, 2, 'lion');
  // أداة خاصة مستقلة في (6, 6)
  set(g, 6, 6, 'pearl', 'rocketH');

  assert.equal(g.beginAction(4 * N + 2, 5 * N + 2), true);
  assert.equal(g.beginAction(6 * N + 6, 6 * N + 6), true);
  assert.equal(g.moves, 18);

  const step1 = g.stepCascade();
  assert.equal(step1, 'clear');
  const clearFrame = g.takeFrames().find((f) => f.kind === 'clear');
  // يجب أن يظهر كل من مسح السحبة 1 (pop) وإطلاق الصاروخ (row) دون ضياع السحبة
  assert.ok(clearFrame.fx.some((x) => x.type === 'pop'), 'السحبة الأولى حُلّت ولم تُسقط');
  assert.ok(clearFrame.fx.some((x) => x.type === 'row' && x.r === 6), 'الصاروخ أُطلق في الموجة نفسها');
  while (g.hasPending()) g.stepCascade();
  assert.equal(g.turn, 2);
});

test('9. التبديل أثناء مرحلة cascade يحل السحبة الجديدة فقط دون فقء الأعمدة الهابطة مبكراً', () => {
  const g = board();
  // تطابق أول يسبب سقوطاً في العمود 0..2 ثم يترك تطابقاً ثانوياً جاهزاً في (2,0)(2,1)(2,2) بعد السقوط
  set(g, 5, 0, 'lion'); set(g, 5, 1, 'lion'); set(g, 4, 2, 'lion');
  // سحبة ثانية مستقلة في الأعمدة 5..7
  set(g, 6, 5, 'pearl'); set(g, 6, 6, 'pearl'); set(g, 5, 7, 'pearl');

  assert.equal(g.beginAction(4 * N + 2, 5 * N + 2), true);
  assert.equal(g.stepCascade(), 'clear');
  assert.equal(g.stepCascade(), 'fall');
  // زرع تطابق شلالي في العمود 0..2 على السطر 0 (يحاكي استمرار فحص cascade بعد السقوط)
  set(g, 0, 0, 'crown'); set(g, 0, 1, 'crown'); set(g, 0, 2, 'crown');
  const crownIds = [0, 1, 2].map((c) => g.cells[c].piece.id);
  g.takeFrames();

  // تنفيذ السحبة الثانية في الأعمدة 5..7 قبل خطوة cascade
  assert.equal(g.beginAction(5 * N + 7, 6 * N + 7), true);
  assert.equal(g.stepCascade(), 'clear');
  const swap2Clear = g.takeFrames().find((f) => f.kind === 'clear');
  assert.ok(swap2Clear.fx.some((x) => x.type === 'pop' && x.cell >= 6 * N + 5), 'تُحل السحبة الثانية فوراً');
  // لم تُبتلع قطع العمود 0..2 أثناء حل السحبة الثانية
  for (let c = 0; c < 3; c++) {
    assert.equal(g.cells[c].piece?.id, crownIds[c], 'يبقى العمود الآخر حتى دورة cascade');
  }
  assert.equal(g.stepCascade(), 'fall');
  assert.equal(g.stepCascade(), 'clear'); // الآن تُلتقط مطابقة الشلال مع chain++
  const cascadeClear = g.takeFrames().find((f) => f.kind === 'clear');
  assert.equal(cascadeClear.meta.chain, 1, 'يرتفع عدّاد الشلال chain للصوت المتصاعد');
});

test('10. دمج Light Ball + أداة يصدر خطوة transform منفصلة قبل clear ليرى اللاعب التحوّل', () => {
  const g = board();
  set(g, 4, 3, 'lion', 'light');
  set(g, 4, 4, 'pearl', 'tnt');
  assert.equal(g.beginAction(4 * N + 3, 4 * N + 4), true);
  g.takeFrames();

  assert.equal(g.stepCascade(), 'transform', 'تتوقف الخطوة عند transform أولاً');
  const tf = g.takeFrames();
  assert.equal(tf.length, 1);
  assert.equal(tf[0].kind, 'transform');
  assert.ok(tf[0].fx.some((x) => x.type === 'zap'));
  assert.ok(tf[0].cells.some((c) => c.piece?.special === 'tnt'), 'تتحول القطع إلى TNT قبل الانفجار');

  assert.equal(g.stepCascade(), 'clear', 'تُفجّر القطع المحوّلة في الخطوة التالية');
  const cf = g.takeFrames();
  assert.ok(cf[0].fx.some((x) => x.type === 'blast'));
  while (g.hasPending()) g.stepCascade();
  assert.ok(g.cells.every((c) => c.piece));
});

test('11. قراءة التشقق في ice2 وتدرّج أزمنة السقوط والاستجابة بنقرة واحدة', () => {
  assert.equal(blockArt({ type: 'ice2', hp: 2 }), 'match3_gems/ice2');
  assert.equal(blockArt({ type: 'ice2', hp: 1 }), 'match3_gems/ice1');
  assert.equal(blockArt({ type: 'tray', hp: 3 }), 'blockers/tray3');
  assert.equal(blockArt({ type: 'tray', hp: 1 }), 'blockers/tray1');

  assert.ok(fallDurationForDist(1) < fallDurationForDist(4));
  assert.ok(fallDurationForDist(4) < fallDurationForDist(7));
  assert.ok(SWAP_MS < CLEAR_MS && CLEAR_MS < TRANSFORM_MS);

  const gv = fs.readFileSync(new URL('../js/ui/game-view.js', import.meta.url), 'utf8');
  assert.equal(/piece\?\.special/.test(gv), true, 'تفعيل فوري للأداة الخاصة بنقرة واحدة');
  assert.equal(gv.includes('clearTimeout(hintTimer)'), true, 'إلغاء مؤقت التلميح عند بدء أي تبديل');
  assert.equal(gv.replaceAll(' ', '').includes('cubic-bezier(.42,0,.9,.62)'), true, 'منحنى تسارع جاذبية واقعي');
});
