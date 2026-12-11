import { checkpoint, restoreCheckpoint } from '../core/checkpoint.js';
import { Game, N } from '../core/engine.js';
import { generateLevel } from '../core/levels.js';
import { BLOCKERS } from '../core/defs.js';
import { CONFIG } from '../config/game.js';
import { purchase, spendCoins, winReward } from '../core/economy.js';
import { levelTip } from './level-tip.js';
import { openHelp } from './help.js';
import { db, save, me, refreshLives, log } from './store.js';
import { sound } from './sound.js';
import { el, img, btn, modal, toast, closeAll, A } from './dom.js';
import { t } from './i18n.js';
import { boosterFX } from './booster-fx.js';
import { planEffects, FX_TIME } from './fx-timeline.js';
import { scenery } from './scenery.js';
import { PIECE_TIME, travelFrames } from './piece-motion.js';
import { removalFrames } from './impact-motion.js';
import { obstacleLook } from './obstacle-art.js';

const SPECIAL_ART = { rocketH: 'match3_gems/rocket', rocketV: 'match3_gems/rocket', propeller: 'boosters/propeller', tnt: 'boosters/tnt', light: 'specials/light.svg' };
const BLOCK_ART = { ice1: 'match3_gems/ice1', ice2: 'match3_gems/ice2', snow: 'hud_elements/snow' };
const art = (type, hp, max) => obstacleLook(type, hp, max) || BLOCK_ART[type] || `blockers/${type}`;
export const goalArt = (type) => type === 'key' ? 'blockers/key' : BLOCKERS[type] ? art(type) : `match3_gems/${type}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export let current = null; // للوحة المطور

export function startLevel(n, { onExit, test = false, resume = false }) {
  const p = me();
  const restored = resume && !test ? restoreCheckpoint(db.activeRound, p.id) : null;
  const level = restored?.game.level ?? generateLevel(n, db.overrides.levels?.[n]);
  const game = restored?.game ?? new Game(level, (Date.now() % 1e9) ^ level.seed);
  let paused = false, pendingPause = false;
  const lifetime = new AbortController();
  let busy = false, selected = null, tool = null, hintTimer = 0, finished = false, started = restored?.started ?? false;

  const board = el('div', { class: 'board', dir: 'ltr' });
  const tiles = el('div', { class: 'layer' }), pieces = el('div', { class: 'layer' }), blocks = el('div', { class: 'layer' }), fxl = el('div', { class: 'layer fx' });
  board.append(tiles, pieces, blocks, fxl);
  const specialFX = boosterFX(fxl, board, N);
  const movesNum = el('b', {}, String(game.moves));
  const goalBox = el('div', { class: 'goal-list' });
  const hint = el('div', { class: 'hintline', 'aria-live': 'polite' });
  const boosters = el('div', { class: 'boosters' });
  const root = el('section', { class: 'screen game' },
    scenery(),
    el('header', { class: 'game-head' },
      el('div', { class: 'level-tag' }, `${t('level')} ${n}`),
      el('div', { class: 'goals' }, el('small', {}, t('goals')), goalBox),
      el('div', { class: 'moves' }, el('small', {}, t('moves')), movesNum)),
    levelTip(level, test), el('div', { class: 'board-wrap' }, board), hint,
    el('footer', { class: 'game-foot' }, btn('', pause, 'icon pausebtn', { 'aria-label': t('paused') }), boosters));

  const pos = (node, i) => { node.style.transform = `translate(${(i % N) * 100}%, ${Math.floor(i / N) * 100}%)`; };
  const pieceNodes = new Map(), blockNodes = new Map();
  let goalsSignature = '';

  function renderGoals(goals) {
    const signature = JSON.stringify(goals);
    if (signature === goalsSignature) return;
    goalsSignature = signature;
    goalBox.replaceChildren(...goals.map((g) => el('div', { class: 'goal' }, img(goalArt(g.type), '', g.type), el('span', {}, g.left > 0 ? String(g.left) : '✓'))));
  }
  function render(frame) {
    movesNum.textContent = frame.moves;
    renderGoals(frame.goals);
    const alive = new Set();
    frame.cells.forEach((cell, i) => {
      const piece = cell.piece;
      if (!piece) return;
      alive.add(piece.id);
      let node = pieceNodes.get(piece.id);
      const look = `${piece.color}|${piece.special}|${piece.key}`;
      if (!node) {
        node = el('div', { class: 'cell piece' });
        pos(node, frame.kind === 'fall' ? (i % N) - N : i);
        pieces.append(node);
        pieceNodes.set(piece.id, node);

      }
      if (node.dataset.look !== look) {
        node.dataset.look = look;
        const pic = img(piece.special ? SPECIAL_ART[piece.special] : `match3_gems/${piece.color}`, `gem ${piece.special || ''}`, piece.special ? t(piece.special) : piece.color);
        node.replaceChildren(pic, ...(piece.key ? [img('blockers/key', 'keymark', 'key')] : []));
      }
      if (node.dataset.at !== String(i)) {
        const old = node.dataset.at === undefined ? null : Number(node.dataset.at);
        node.dataset.at = i;
        node.getAnimations().forEach((animation) => animation.cancel());
        pos(node, i);
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reduced && (old !== null || frame.kind === 'fall')) {
          const from = old ?? i - N * 3;
          node.animate(travelFrames(from, i, frame.kind, N), {
            duration: PIECE_TIME[frame.kind] ?? PIECE_TIME.swap,
            easing: frame.kind === 'fall' ? 'cubic-bezier(.32,0,.7,1)' : 'cubic-bezier(.2,.75,.25,1)',
          });
          if (frame.kind === 'fall') node.firstChild?.animate([
            { scale: '1 1' }, { scale: '1.14 .85', offset: .45 }, { scale: '1 1' },
          ], { delay: PIECE_TIME.fall * .82, duration: 130 });
        }
      }
    });
    for (const [id, node] of pieceNodes) if (!alive.has(id)) { pieceNodes.delete(id); node.classList.add('pop'); setTimeout(() => node.remove(), 180); }

    const activeBlocks = new Set();
    frame.cells.forEach((cell, i) => {
      const b = cell.block || cell.over;
      if (!b) return;
      if (b.type === 'giant' && b.anchor !== i) return;
      const closed = b.type !== 'gate' || b.closed;
      const key = `${b.id}:${i}`;
      activeBlocks.add(key);
      let node = blockNodes.get(key);
      const look = `${b.type}:${b.hp}:${b.max}:${closed}`;
      if (!node) {
        node = el('div', { class: `cell blocker b-${b.type}` }, img(art(b.type, b.hp, b.max), '', b.type));
        blockNodes.set(key, node); blocks.append(node);
      }
      node.classList.toggle('open', !closed);
      node.title = BLOCKERS[b.type][db.settings.lang === 'en' ? 'en' : 'ar'];
      if (node.dataset.look !== look) {
        node.dataset.look = look;
        const pic = node.firstElementChild;
        pic.getAnimations().forEach(animation => animation.cancel());
        pic.src = A(art(b.type, b.hp, b.max));
      }
      node.dataset.at = i;
      node.dataset.hp = b.hp;
      node.style.setProperty('--hp-ratio', b.hp / b.max);
      node.classList.toggle('wounded', b.hp < b.max);
      if (b.max > 1 && b.type !== 'ice2') {
        let badge = node.querySelector('.hp');
        if (!badge) { badge = el('i', { class: 'hp' }); node.append(badge); }
        badge.textContent = b.hp;
      }
      // الصخرة 2×2 أكبر من الخلية، فنضعها بـ left/top
      if (b.type === 'giant') { node.style.left = `${(i % N) * 12.5}%`; node.style.top = `${Math.floor(i / N) * 12.5}%`; }
      else pos(node, i);
    });
    for (const [key, node] of blockNodes) if (!activeBlocks.has(key)) { node.remove(); blockNodes.delete(key); }
  }

  function particles(i) {
    for (let k = 0; k < 6; k++) {
      const dot = el('i', { class: `shard ${k % 2 ? 'gold' : ''}`, style: `left:${(i % N) * 12.5 + 6}%;top:${Math.floor(i / N) * 12.5 + 6}%` });
      fxl.append(dot);
      const a = (k / 6) * 6.28 + Math.random();
      dot.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * 30}px,${Math.sin(a) * 30}px) scale(.2)`, opacity: 0 }], { duration: 420, easing: 'ease-out' }).onfinish = () => dot.remove();
    }
  }
  function effects(list, decorations = true) {
    let duration = 0;
    for (const f of list) {
      if (!decorations && f.type === 'pop') continue;
      duration = Math.max(duration, specialFX.effect(f));
      if (f.type === 'pop' || f.type === 'crack') {
        if (f.type === 'pop' && fxl.childElementCount < 48 && !matchMedia('(prefers-reduced-motion: reduce)').matches) particles(f.cell);
        sound.play(f.type === 'pop' ? 'match' : 'crack');
      } else if (f.type === 'create') sound.play('create');
      else if (['row', 'col', 'fly'].includes(f.type)) { /* الصوت مع انطلاق المؤثر نفسه */ }
      else if (['blast', 'zap'].includes(f.type)) { /* الصوت مع لحظة الاصطدام */ }
      else if (f.type === 'shuffle') toast(t('shuffled'));
    }
    return duration;
  }
  async function present(frame) {
    specialFX.beginFrame();
    const plan = planEffects(frame.fx, N);
    const heroClear = frame.fx.some(f => ['blast', 'zap'].includes(f.type));
    const timers = [];
    const later = (fn, delay) => timers.push(setTimeout(() => { if (root.isConnected) fn(); }, delay));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const speed = reduced ? .12 : 1;
    for (const { fx, start } of plan.scheduled) later(() => effects([fx]), start * speed);
    const nextPieces = new Set(frame.cells.flatMap((c) => c.piece ? [c.piece.id] : []));
    let last = plan.duration;
    for (const [id, node] of pieceNodes) {
      if (nextPieces.has(id)) continue;
      const cell = Number(node.dataset.at);
      const impact = plan.hits.get(cell) ?? (plan.scheduled.length ? FX_TIME.charge : 0);
      last = Math.max(last, impact);
      const gem = node.firstElementChild;
      if (gem) {
        // تشحن القطعة أولاً، ثم تتفتت بالضبط عند مرور الضربة.
        if (gem.matches('.rocketH,.rocketV,.tnt,.light,.propeller')) gem.animate([
          { transform: 'scale(1)', opacity: 1 },
          { transform: 'scale(1.13,.9)', opacity: 1, offset: .45 },
          { transform: 'scale(1)', opacity: 1, offset: .99 },
        ], { duration: Math.max(1, impact * speed), fill: 'forwards' });
        later(() => {
          gem.getAnimations().forEach((a) => a.cancel());
          gem.animate(reduced ? [{ opacity: 1 }, { opacity: 0 }] : removalFrames(plan.impacts.get(cell), cell, N),
            { duration: 150 * speed, fill: 'forwards', easing: 'cubic-bezier(.2,.8,.3,1)' });
        }, impact * speed);
      }
    }
    for (const node of blocks.children) {
      const i = Number(node.dataset.at);
      const after = frame.cells[i].block || frame.cells[i].over;
      if (after && String(after.hp) === node.dataset.hp) continue;
      const impact = plan.hits.get(i) ?? 0;
      last = Math.max(last, impact);
      later(() => {
        const pic = node.firstElementChild;
        if (!pic) return;
        if (after) {
          pic.src = A(art(after.type, after.hp, after.max));
          const badge = node.querySelector('.hp');
          if (badge) badge.textContent = after.hp;
          node.style.setProperty('--hp-ratio', after.hp / after.max);
          node.classList.toggle('wounded', after.hp < after.max);
        }
        pic.animate([
          { transform: 'scale(1)', opacity: 1 },
          { transform: 'scale(1.13)', opacity: 1, offset: .3 },
          { transform: after ? 'scale(1)' : 'scale(1.35) rotate(8deg)', opacity: after ? 1 : 0 },
        ], { duration: 160 * speed, fill: 'forwards', easing: 'ease-out' });
      }, impact * speed);
    }
    for (const fx of frame.fx) {
      if (fx.type === 'pop' || fx.type === 'crack') later(() => effects([fx], !heroClear), (plan.hits.get(fx.cell) ?? 0) * speed);
      else if (fx.type === 'shuffle') effects([fx]);
    }
    if (plan.scheduled.length || frame.kind === 'clear') {
      await wait((last + 160) * speed);
      if (!root.isConnected) { timers.forEach(clearTimeout); return false; }
    }
    render(frame);
    await wait(((PIECE_TIME[frame.kind] ?? 20) + (frame.kind === 'fall' ? 90 : 0)) * speed);
    return root.isConnected;
  }
  async function run() {
    // المحاكاة اكتملت قبل العرض؛ نحفظ نتيجتها والرصيد معًا قبل أول انتظار.
    if (!test) { db.activeRound = checkpoint(game, p.id, started); save(); }
    busy = true;
    clearTimeout(hintTimer);
    pieces.querySelectorAll('.hinting,.selected,.combo').forEach((node) => node.classList.remove('hinting', 'selected', 'combo'));
    let cascade = 0;
    for (const frame of game.takeFrames()) {
      if (!root.isConnected) return;
      if (frame.kind === 'clear' && ++cascade > 1) sound.play('combo', { pitch: Math.min(1.3, 1 + cascade * .04) });
      if (!await present(frame)) return;
      if (frame.kind === 'fall') sound.play('land');
    }
    busy = false;
    drawBoosters();
    armHint();
    if (game.status !== 'playing') { pendingPause = false; end(); }
    else if (pendingPause) { pendingPause = false; pause(); }
  }
  function armHint() {
    clearTimeout(hintTimer);
    if (paused || busy || finished) return;
    pieces.querySelectorAll('.hinting').forEach((n) => n.classList.remove('hinting'));
    if (!CONFIG.flags.idleHint) return;
    // قطعتان خاصتان متجاورتان تتوهجان فوراً
    pieces.querySelectorAll('.combo').forEach((n) => n.classList.remove('combo'));
    game.cells.forEach((c, i) => {
      for (const j of [i % N < N - 1 ? i + 1 : -1, i + N]) if (c.piece?.special && game.cells[j]?.piece?.special) {
        pieceNodes.get(c.piece.id)?.classList.add('combo'); pieceNodes.get(game.cells[j].piece.id)?.classList.add('combo');
      }
    });
    hintTimer = setTimeout(() => {
      const [a, b] = game.possibleMoves()[0] || [];
      for (const i of [a, b]) pieceNodes.get(game.cells[i]?.piece?.id)?.classList.add('hinting');
    }, 5000);
  }
  function select(i) {
    pieces.querySelectorAll('.selected').forEach((n) => n.classList.remove('selected'));
    selected = i;
    if (i !== null) pieceNodes.get(game.cells[i].piece?.id)?.classList.add('selected');
  }
  // أول حركة تستهلك قلباً، ويعود عند الفوز
  function takeLife() {
    if (started || test) return;
    started = true;
    refreshLives(p); p.lives = Math.max(0, p.lives - 1); refreshLives(p); save();
  }
  function trySwap(a, b) {
    if (busy || paused || finished || game.status !== 'playing') return;
    select(null);
    if (game.swap(a, b)) { takeLife(); sound.play('swap'); sound.vibrate(); run(); }
    else if (a !== b) {
      sound.play('invalid');
      for (const [x, y] of [[a, b], [b, a]]) {
        const d = `${((y % N) - (x % N)) * 25}% ${(Math.floor(y / N) - Math.floor(x / N)) * 25}%`;
        pieceNodes.get(game.cells[x].piece?.id)?.firstChild.animate([{ translate: '0 0' }, { translate: d }, { translate: '0 0' }], { duration: 220 });
      }
    }
  }
  const cellAt = (e) => {
    const r = board.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * N), y = Math.floor(((e.clientY - r.top) / r.height) * N);
    return x >= 0 && x < N && y >= 0 && y < N ? y * N + x : null;
  };
  let down = null;
  board.addEventListener('pointerdown', async (e) => {
    const i = cellAt(e);
    if (busy || paused || i === null || game.status !== 'playing') return;
    if (tool) {
      const name = tool;
      tool = null;
      if (game.booster(name, i)) {
        busy = true; clearTimeout(hintTimer); spend(name);
        if (name === 'hammer') sound.play('hammer');
        await specialFX.tool(name, i);
        if (root.isConnected) run();
      }
      hint.textContent = ''; drawBoosters();
      return;
    }
    down = { i, x: e.clientX, y: e.clientY };
    board.setPointerCapture(e.pointerId);
  });
  board.addEventListener('pointermove', (e) => {
    if (!down || busy || paused) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < board.clientWidth / N / 3) return;
    const horizontal = Math.abs(dx) > Math.abs(dy), a = down.i;
    const r = Math.floor(a / N) + (horizontal ? 0 : Math.sign(dy)), c = (a % N) + (horizontal ? Math.sign(dx) : 0);
    down = null;
    if (r >= 0 && r < N && c >= 0 && c < N) trySwap(a, r * N + c);
  });
  board.addEventListener('pointerup', () => {
    if (!down || busy || paused) return;
    const { i } = down;
    down = null;
    const piece = game.cells[i].piece;
    if (selected !== null && selected !== i && game.adjacent(selected, i)) trySwap(selected, i);
    else if (piece?.special && selected === i) trySwap(i, i);
    else if (game.movable(game.cells[i])) { sound.play('click'); select(i); }
  });

  function spend(name) { takeLife(); p.boosters[name]--; if (!test) db.activeRound = checkpoint(game, p.id, started); save(); }
  function drawBoosters() {
    boosters.replaceChildren(...['hammer', 'arrow', 'cannon', 'shuffle'].map((name) => {
      const have = p.boosters[name] || 0;
      return el('button', { class: `booster ${tool === name ? 'active' : ''} ${have ? '' : 'empty'}`, type: 'button', onclick: async () => {
        if (busy || paused || game.status !== 'playing') return;
        sound.play('click');
        if (!have) return buyBooster(name);
        if (name === 'shuffle') {
          if (game.booster('shuffle')) {
            busy = true; clearTimeout(hintTimer); spend(name);
            await specialFX.tool(name);
            if (root.isConnected) run();
          }
          return;
        }
        tool = tool === name ? null : name;
        hint.textContent = tool ? `${t(name)} — ${t('pickTarget')}` : '';
        drawBoosters();
      } }, img(`boosters/${name}`, '', t(name)), el('i', {}, have ? String(have) : '+'), el('small', {}, t(name)));
    }));
  }
  function buyBooster(name) {
    if (p.coins < CONFIG.prices[name]) return toast(t('noCoins'));
    let bought = false;
    const dialog = modal(t(name), [el('p', {}, `🪙 ${CONFIG.prices[name]}`), btn(t('buy'), () => {
      if (bought || !root.isConnected || game.status !== 'playing') return;
      const result = purchase(p, name, CONFIG);
      if (result !== 'ok') return toast(t(result === 'funds' ? 'noCoins' : 'invalidBalance'));
      bought = true; save(); dialog.close(); drawBoosters(); sound.play('reward');
    }, 'gold')]);
  }
  function exit(next) { if (!test) { delete db.activeRound; save(); } lifetime.abort(); board.getAnimations({ subtree: true }).forEach((animation) => animation.cancel()); specialFX.dispose(); clearTimeout(hintTimer); current = null; closeAll(); onExit(next); }
  function pause() {
    if (finished || paused || !root.isConnected) return;
    if (busy) { pendingPause = true; toast(t('pausingSoon')); return; }
    paused = true; specialFX.pause(); down = null; select(null); clearTimeout(hintTimer);
    const pausedAnimations = board.getAnimations({ subtree: true }).filter((a) => a.playState === 'running');
    pausedAnimations.forEach((animation) => animation.pause());
    const m = modal(t('paused'), [
      btn(t('resume'), () => m.close(), 'gold'),
      btn(t('howToPlay'), openHelp, 'blue'),
      btn(started ? t('quit') : t('leaveLevel'), () => exit(), 'blue'),
    ], { closable: false, onClose: () => {
      paused = false; specialFX.resume();
      if (root.isConnected) { pausedAnimations.forEach((animation) => { if (animation.playState === 'paused') animation.play(); }); armHint(); }
    } });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && root.isConnected && game.status === 'playing') pause();
  }, { signal: lifetime.signal });
  board.addEventListener('pointercancel', () => { down = null; });
  function end() {
    if (finished) return;
    clearTimeout(hintTimer);
    if (!test) delete db.activeRound;
    if (game.status === 'won') {
      finished = true;
      sound.play('win');
      const stars = game.moves >= level.moves * .3 ? 3 : game.moves >= level.moves * .1 ? 2 : 1;
      const previousStars = p.levelStars?.[n] ?? (n < p.level ? 3 : 0);
      const reward = winReward(previousStars, stars, game.moves, CONFIG);
      const coins = reward.coins;
      if (!test) {
        p.coins += coins; p.stars += reward.stars; p.levelStars ??= {}; p.levelStars[n] = Math.max(previousStars, stars); if (started) p.lives = Math.min(CONFIG.maxLives, p.lives + 1);
        refreshLives(p);
        if (n >= p.level) p.level = Math.min(250, n + 1);
        const clan = db.clans.find((c) => c.joined); if (clan) clan.score += reward.stars * 10;
        save();
      }
      log(`win level ${n} stars ${stars}`);
      modal(t('victory'), [el('div', { class: 'stars' }, '★'.repeat(stars) + '☆'.repeat(3 - stars)), img('hud_elements/king', 'hero'), el('p', {}, `🪙 +${coins}`),
        n < 250 && btn(t('next'), () => exit(n + 1), 'gold'), btn(t('lobby'), () => exit(), 'blue')], { closable: false });
    } else {
      if (!test) save();
      sound.play('lose');
      const price = CONFIG.prices.moves;
      let continued = false;
      const m = modal(t('outMoves'), [img('ui_icons/icecube', 'hero'),
        btn(`${t('more')} · 🪙 ${price}`, () => {
          if (continued || !root.isConnected || game.status !== 'lost') return;
          if (!spendCoins(p, price)) return toast(t('noCoins'));
          continued = true; save(); m.close(); game.addMoves(5); game.snap([], 'end'); run();
        }, 'gold'),
        btn(t('retry'), () => exit(n), 'blue'), btn(t('giveUp'), () => exit(), 'blue')], { closable: false });
    }
  }

  // البلاطات
  game.cells.forEach((c, i) => { if (!c.void) { const tile = el('div', { class: 'cell tile' }); pos(tile, i); tiles.append(tile); } });
  game.snap([], 'state');
  render(game.takeFrames().at(-1));
  drawBoosters();
  armHint();
  current = {
    n, game,
    win() { if (busy) return; game.status = 'won'; end(); },
    lose() { if (busy) return; game.moves = 0; game.status = 'lost'; end(); },
  };
  if (restored && game.status !== 'playing') queueMicrotask(end);
  return root;
}
