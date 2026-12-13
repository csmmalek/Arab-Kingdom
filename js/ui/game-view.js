import { Game, N } from '../core/engine.js';
import { generateLevel, TOTAL_LEVELS } from '../core/levels.js';
import { BLOCKERS } from '../core/defs.js';
import {
  SPECIAL_ART, blockArt, goalArt,
  SWAP_MS, CLEAR_MS, TRANSFORM_MS, SHUFFLE_MS, fallDurationForDist,
} from '../core/board-timing.js';
import { CONFIG } from '../config/game.js';
import { db, save, me, log, applyServerProfile } from './store.js';
import { sound } from './sound.js';
import { el, img, btn, modal, toast, closeAll } from './dom.js';
import { t } from './i18n.js';
import { awardEventPoints } from './events.js';
import { maxParticles, animOn } from './prefs.js';
import { openAccount } from './account.js';
import { getFirebaseState } from '../firebase/client.js';
import { buyBooster as buyBoosterServer, startLevelSessionServer, recordLevelResult, consumeInGameItem } from '../firebase/economy.js';
import { newRequestId } from '../firebase/validators.js';
import { friendlyFirebaseError } from '../firebase/errors.js';

export { goalArt, blockArt, fallDurationForDist };

export let current = null; // لاختبار المراحل من لوحة المشرف

export function startLevel(n, { onExit, test = false, startPieces = [], free = false }) {
  const level = generateLevel(n, db.overrides.levels?.[n]);
  const game = new Game(level, (Date.now() % 1e9) ^ level.seed);
  if (startPieces.length) game.addSpecials(startPieces);
  const p = me();

  let selected = null;
  let tool = null;
  let hintTimer = 0;
  let pumpTimer = 0;
  let paused = false;
  let finished = false;
  let iceSent = false;
  let started = false;

  // تتبّع قفل كل خلية/قطعة بالزمن الحقيقي للسماح بالتبديل الفوري في الخلايا الساكنة أثناء سقوط أعمدة أخرى
  const cellBusyUntil = new Float64Array(N * N);
  const pieceBusyUntil = new Map();

  const board = el('div', { class: 'board', dir: 'ltr' });
  const tiles = el('div', { class: 'layer' });
  const pieces = el('div', { class: 'layer' });
  const blocks = el('div', { class: 'layer' });
  const fxl = el('div', { class: 'layer fx' });
  board.append(tiles, pieces, blocks, fxl);

  const movesNum = el('b', {}, String(game.moves));
  const goalBox = el('div', { class: 'goal-list' });
  const hint = el('div', { class: 'hintline', 'aria-live': 'polite' });
  const boosters = el('div', { class: 'boosters' });
  const root = el('section', { class: 'screen game' },
    el('header', { class: 'game-head' },
      el('div', { class: 'level-tag' }, `${t('level')} ${n}`,
        level.tier && level.tier !== 'normal' ? el('span', { class: `tier-pill ${level.tier}` }, t(level.tier === 'super' ? 'tierSuper' : 'tierHard')) : null),
      el('div', { class: 'goals' }, el('small', {}, t('goals')), goalBox),
      el('div', { class: 'moves' }, el('small', {}, t('moves')), movesNum)),
    el('div', { class: 'board-wrap' }, board), hint,
    el('footer', { class: 'game-foot' }, btn('', pause, 'icon pausebtn', { 'aria-label': t('paused') }), boosters));

  const pos = (node, i) => { node.style.transform = `translate(${(i % N) * 100}%, ${Math.floor(i / N) * 100}%)`; };
  const posRC = (node, r, c) => { node.style.transform = `translate(${c * 100}%, ${r * 100}%)`; };

  const pieceNodes = new Map();
  const blockNodes = new Map();

  const isCellLocked = (i) => {
    const now = performance.now();
    const pid = game.cells[i]?.piece?.id;
    const pUntil = pid ? (pieceBusyUntil.get(pid) || 0) : 0;
    return now < Math.max(cellBusyUntil[i], pUntil);
  };

  const lockCell = (i, ms, now = performance.now()) => {
    if (i < 0 || i >= N * N) return;
    cellBusyUntil[i] = Math.max(cellBusyUntil[i], now + ms);
    const pid = game.cells[i]?.piece?.id;
    if (pid) pieceBusyUntil.set(pid, Math.max(pieceBusyUntil.get(pid) || 0, now + ms));
  };

  function renderGoals(goals) {
    goalBox.replaceChildren(...goals.map((g) => el('div', { class: 'goal' }, img(goalArt(g.type), '', g.type), el('span', {}, g.left > 0 ? String(g.left) : '✓'))));
  }

  function render(frame) {
    const now = performance.now();
    movesNum.textContent = frame.moves;
    renderGoals(frame.goals);

    const fallMap = new Map();
    if (frame.kind === 'fall' && Array.isArray(frame.meta?.moves)) {
      for (const m of frame.meta.moves) fallMap.set(m.id, m);
    }
    const createdCells = new Set(
      (frame.fx || []).filter((f) => f.type === 'create').map((f) => f.cell),
    );

    const alive = new Set();
    frame.cells.forEach((cell, i) => {
      const piece = cell.piece;
      if (!piece) return;
      alive.add(piece.id);
      let node = pieceNodes.get(piece.id);
      const look = `${piece.color}|${piece.special}|${piece.key}`;
      const fm = fallMap.get(piece.id);

      if (!node) {
        const drops = frame.kind === 'fall' || frame.kind === 'init';
        node = el('div', { class: 'cell piece' });
        if (fm?.spawned) {
          posRC(node, fm.fromR, fm.toC);
        } else if (drops) {
          pos(node, (i % N) - N);
        } else {
          pos(node, i);
        }
        if (frame.kind === 'init') {
          node.style.transitionDelay = `${Math.floor(i / N) * 42 + (i % N) * 16}ms`;
        }
        pieces.append(node);
        pieceNodes.set(piece.id, node);
        if (drops || fm?.spawned) node.getBoundingClientRect();
      }

      if (node.dataset.look !== look) {
        node.dataset.look = look;
        const pic = img(piece.special ? SPECIAL_ART[piece.special] : `match3_gems/${piece.color}`, `gem ${piece.special || ''}`, piece.special || piece.color);
        node.replaceChildren(pic, ...(piece.key ? [img('blockers/key', 'keymark', 'key')] : []));
      }

      if (createdCells.has(i) && animOn()) {
        node.firstChild?.animate([
          { transform: 'scale(0.55)', filter: 'brightness(2)' },
          { transform: 'scale(1.25)', filter: 'brightness(1.7)', offset: 0.55 },
          { transform: 'scale(1)', filter: 'brightness(1)' },
        ], { duration: 280, easing: 'cubic-bezier(.22, 1.35, .4, 1)' });
      }

      if (node.dataset.at !== String(i)) {
        const hadPos = node.dataset.at !== undefined;
        node.dataset.at = String(i);

        let dur = SWAP_MS;
        let easing = 'cubic-bezier(.22, .85, .36, 1)';
        if (frame.kind === 'fall' && fm) {
          dur = fallDurationForDist(fm.dist);
          easing = 'cubic-bezier(.42, 0, .9, .62)';
          pieceBusyUntil.set(piece.id, now + dur);
          cellBusyUntil[i] = Math.max(cellBusyUntil[i], now + dur);
        } else if (frame.kind === 'init') {
          dur = 360;
          easing = 'cubic-bezier(.28, .05, .42, 1.08)';
        } else if (frame.kind === 'swap') {
          dur = SWAP_MS;
          pieceBusyUntil.set(piece.id, now + dur);
          cellBusyUntil[i] = Math.max(cellBusyUntil[i], now + dur);
        } else if (frame.kind === 'shuffle') {
          dur = 300;
        }

        node.style.transitionDuration = `${dur}ms`;
        node.style.transitionTimingFunction = easing;
        pos(node, i);

        if (animOn() && ((hadPos && frame.kind === 'fall' && fm) || frame.kind === 'init')) {
          const squish = Math.min(0.14, 0.06 + (fm?.dist || 1) * 0.015);
          node.firstChild?.animate(
            [
              { scale: '1 1', offset: 0 },
              { scale: `${1 + squish} ${1 - squish}`, offset: 0.45 },
              { scale: '1 1', offset: 1 },
            ],
            { duration: 150, delay: Math.max(0, dur - 25), easing: 'ease-out' },
          );
        }
        if (frame.kind === 'init' && node.style.transitionDelay) {
          setTimeout(() => { node.style.transitionDelay = ''; }, 900);
        }
      }
    });

    for (const [id, node] of pieceNodes) {
      if (!alive.has(id)) {
        pieceNodes.delete(id);
        pieceBusyUntil.delete(id);
        node.classList.add('pop');
        setTimeout(() => node.remove(), 170);
      }
    }

    // تحديث مستمر للعوائق بالحفاظ على عقد DOM لحركات الكسر والتشقق المقروءة
    const aliveBlocks = new Set();
    frame.cells.forEach((cell, i) => {
      const b = cell.block || cell.over;
      if (!b) return;
      if (b.type === 'giant' && b.anchor !== i) return;
      aliveBlocks.add(b.id);
      const closed = b.type !== 'gate' || b.closed;
      let entry = blockNodes.get(b.id);

      if (!entry) {
        const node = el('div', {
          class: `cell blocker b-${b.type} ${closed ? '' : 'open'}`,
          title: BLOCKERS[b.type][db.settings.lang === 'en' ? 'en' : 'ar'],
        }, img(blockArt(b), '', b.type));
        if (b.max > 1 && !['ice2', 'tray'].includes(b.type)) node.append(el('i', { class: 'hp' }, String(b.hp)));
        if (b.type === 'giant') { node.style.left = `${(i % N) * 12.5}%`; node.style.top = `${Math.floor(i / N) * 12.5}%`; }
        else pos(node, i);
        blocks.append(node);
        entry = { node, hp: b.hp, closed, type: b.type, cell: i };
        blockNodes.set(b.id, entry);
      } else {
        if (entry.closed !== closed) {
          entry.closed = closed;
          entry.node.classList.toggle('open', !closed);
        }
        if (b.hp < entry.hp) {
          entry.hp = b.hp;
          entry.node.classList.add('damaged');
          const imgEl = entry.node.querySelector('img');
          if (imgEl) imgEl.src = img(blockArt(b), '', b.type).src;
          const hpEl = entry.node.querySelector('.hp');
          if (hpEl) {
            hpEl.textContent = String(b.hp);
            if (animOn()) hpEl.animate([{ transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 200 });
          }
          if (animOn()) {
            entry.node.animate([
              { transform: entry.node.style.transform + ' scale(1)' },
              { transform: entry.node.style.transform + ' scale(1.1) rotate(-4deg)', filter: 'brightness(1.6)', offset: 0.4 },
              { transform: entry.node.style.transform + ' scale(1)', filter: 'brightness(1)' },
            ], { duration: 190, easing: 'ease-out' });
          }
        }
      }
    });

    for (const [id, entry] of blockNodes) {
      if (!aliveBlocks.has(id)) {
        blockNodes.delete(id);
        if (animOn()) {
          const base = entry.node.style.transform || '';
          entry.node.animate([
            { transform: `${base} scale(1)`, opacity: 1 },
            { transform: `${base} scale(1.16) rotate(6deg)`, opacity: 0.9, filter: 'brightness(1.7)', offset: 0.35 },
            { transform: `${base} scale(0.62) rotate(-8deg)`, opacity: 0 },
          ], { duration: 210, easing: 'ease-out', fill: 'forwards' }).onfinish = () => entry.node.remove();
        } else {
          entry.node.remove();
        }
      }
    }
  }

  function particles(i, countScale = 1, gold = false) {
    if (!animOn()) return;
    const count = Math.max(1, Math.round(maxParticles() * countScale));
    for (let k = 0; k < count; k++) {
      const dot = el('i', { class: `shard ${gold || k % 2 ? 'gold' : ''}`, style: `left:${(i % N) * 12.5 + 6}%;top:${Math.floor(i / N) * 12.5 + 6}%` });
      fxl.append(dot);
      const a = (k / count) * 6.28 + Math.random() * 0.5;
      const dist = 20 + Math.random() * 18;
      dot.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${Math.cos(a) * dist}px,${Math.sin(a) * dist}px) scale(.2)`, opacity: 0 },
      ], { duration: 360, easing: 'ease-out' }).onfinish = () => dot.remove();
    }
  }

  function drawZapRay(fromCell, toCell) {
    if (!animOn()) return;
    const fx = (fromCell % N) * 12.5 + 6.25;
    const fy = Math.floor(fromCell / N) * 12.5 + 6.25;
    const tx = (toCell % N) * 12.5 + 6.25;
    const ty = Math.floor(toCell / N) * 12.5 + 6.25;
    const dx = tx - fx;
    const dy = ty - fy;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx) * (180 / Math.PI);
    const ray = el('div', {
      class: 'zap-ray',
      style: `left:${fx}%;top:${fy}%;width:${len}%;transform:translateY(-50%) rotate(${angle}deg)`,
    });
    fxl.append(ray);
    ray.animate([{ opacity: 0.95, scale: '0.2 1' }, { opacity: 1, scale: '1 1', offset: 0.4 }, { opacity: 0, scale: '1 0.4' }], { duration: 280, easing: 'ease-out' }).onfinish = () => ray.remove();
  }

  function effects(list, frame) {
    const flash = (css, ms = 260, kf = [{ opacity: 1 }, { opacity: 0 }]) => {
      const n = el('div', { class: 'flash', style: css });
      fxl.append(n);
      n.animate(kf, { duration: ms, easing: 'ease-out' }).onfinish = () => n.remove();
    };
    const chain = frame?.meta?.chain || 0;
    const now = performance.now();
    let shake = false;
    let playedPop = false;
    let playedCrack = false;
    let playedShatter = false;

    for (const f of list) {
      if (f.type === 'pop') {
        particles(f.cell, 0.8);
        lockCell(f.cell, CLEAR_MS, now);
        if (!playedPop) {
          playedPop = true;
          sound.play('match', { pitch: Math.min(1.56, 1 + chain * 0.08) });
        }
      } else if (f.type === 'crack') {
        particles(f.cell, f.broken ? 1.4 : 0.85, f.broken);
        lockCell(f.cell, CLEAR_MS, now);
        if (f.broken && !playedShatter) {
          playedShatter = true;
          sound.play('shatter');
        } else if (!f.broken && !playedCrack) {
          playedCrack = true;
          sound.play('crack');
        }
      } else if (f.type === 'create') {
        sound.play('create', { pitch: Math.min(1.35, 1 + chain * 0.06) });
        sound.vibrate(14);
      } else if (f.type === 'row') {
        flash(`left:0;width:100%;top:${f.r * 12.5}%;height:12.5%`, 240, [
          { opacity: 0.95, transform: 'scaleX(0.15)' },
          { opacity: 1, transform: 'scaleX(1)', offset: 0.45 },
          { opacity: 0, transform: 'scaleX(1)' },
        ]);
        sound.play('rocket');
        sound.vibrate(22);
        shake = true;
      } else if (f.type === 'col') {
        flash(`top:0;height:100%;left:${f.c * 12.5}%;width:12.5%`, 240, [
          { opacity: 0.95, transform: 'scaleY(0.15)' },
          { opacity: 1, transform: 'scaleY(1)', offset: 0.45 },
          { opacity: 0, transform: 'scaleY(1)' },
        ]);
        sound.play('rocket');
        sound.vibrate(22);
        shake = true;
      } else if (f.type === 'blast') {
        const r = Math.floor(f.cell / N), c = f.cell % N, d = f.radius * 2 + 1;
        flash(`left:${(c - f.radius) * 12.5}%;top:${(r - f.radius) * 12.5}%;width:${d * 12.5}%;height:${d * 12.5}%;border-radius:50%`, 340, [
          { opacity: 0.95, transform: 'scale(0.35)' },
          { opacity: 1, transform: 'scale(1.06)', offset: 0.4 },
          { opacity: 0, transform: 'scale(1.15)' },
        ]);
        sound.play('blast');
        sound.vibrate(38);
        shake = true;
      } else if (f.type === 'zap') {
        f.to.forEach((i) => {
          lockCell(i, TRANSFORM_MS, now);
          drawZapRay(f.from, i);
          flash(`left:${(i % N) * 12.5}%;top:${Math.floor(i / N) * 12.5}%;width:12.5%;height:12.5%;border-radius:50%`, 320);
        });
        sound.play('blast', { pitch: 1.32, volume: 0.68 });
        sound.vibrate(28);
      } else if (f.type === 'fly') {
        const prop = el('div', { class: 'cell flyer' }, img('boosters/propeller', 'gem'));
        fxl.append(prop);
        const at = (i) => `translate(${(i % N) * 100}%, ${Math.floor(i / N) * 100}%)`;
        prop.animate([
          { transform: at(f.from), scale: 1 },
          { transform: at(f.to), scale: 1.24, offset: 0.5 },
          { transform: at(f.to), scale: 1 },
        ], { duration: 310, easing: 'cubic-bezier(.25, .1, .25, 1)' }).onfinish = () => prop.remove();
        sound.play('rocket', { pitch: 1.28, volume: 0.52 });
        sound.vibrate(18);
      } else if (f.type === 'shuffle') {
        toast(t('shuffled'));
      }
    }
    if (shake && animOn()) {
      board.animate([{ translate: '0 0' }, { translate: '3px -2px' }, { translate: '-3px 2px' }, { translate: '0 0' }], { duration: 130 });
    }
  }

  function flushFrames() {
    let maxDelay = 0;
    const frames = game.takeFrames();
    for (const frame of frames) {
      if (!root.isConnected) return 0;
      effects(frame.fx, frame);
      render(frame);
      if (frame.kind === 'swap') {
        maxDelay = Math.max(maxDelay, SWAP_MS);
      } else if (frame.kind === 'transform') {
        maxDelay = Math.max(maxDelay, TRANSFORM_MS);
      } else if (frame.kind === 'clear') {
        maxDelay = Math.max(maxDelay, CLEAR_MS);
      } else if (frame.kind === 'fall') {
        const maxDist = (frame.meta?.moves || []).reduce((m, x) => Math.max(m, x.dist || 0), 0);
        maxDelay = Math.max(maxDelay, maxDist > 0 ? fallDurationForDist(maxDist) : 25);
      } else if (frame.kind === 'shuffle') {
        maxDelay = Math.max(maxDelay, SHUFFLE_MS);
      }
    }
    return maxDelay;
  }

  function schedulePump(delayMs) {
    clearTimeout(pumpTimer);
    pumpTimer = 0;
    if (!root.isConnected || paused || finished) return;
    if (!game.hasPending()) {
      drawBoosters();
      armHint();
      if (game.status !== 'playing') end();
      return;
    }
    pumpTimer = setTimeout(() => {
      pumpTimer = 0;
      if (!root.isConnected || paused || finished) return;
      const stepKind = game.stepCascade();
      const waitMs = flushFrames();
      if (stepKind === 'done' || !game.hasPending()) {
        drawBoosters();
        armHint();
        if (game.status !== 'playing') end();
      } else {
        schedulePump(waitMs || 40);
      }
    }, Math.max(0, delayMs));
  }

  function armHint() {
    clearTimeout(hintTimer);
    pieces.querySelectorAll('.hinting').forEach((n) => n.classList.remove('hinting'));
    if (!CONFIG.flags.idleHint) return;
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

  const winReqId = newRequestId('win');
  const lifeReqId = newRequestId('life');
  let levelSessionId = '';
  let levelSessionPromise = null;

  function ensureLevelSession() {
    if (test || levelSessionId || levelSessionPromise) return levelSessionPromise;
    const fb = getFirebaseState();
    if (!fb.configured || !fb.user) return null;
    levelSessionPromise = startLevelSessionServer(n)
      .then((res) => {
        levelSessionId = res?.sessionId || '';
        return levelSessionId;
      })
      .catch((err) => {
        toast(friendlyFirebaseError(err, db.settings.lang));
        return '';
      });
    return levelSessionPromise;
  }

  ensureLevelSession();

  function takeLife() {
    if (started || test || free) return;
    started = true;
    const fb = getFirebaseState();
    if (!fb.configured || !fb.user) return;
    consumeInGameItem('life', '', lifeReqId)
      .then((res) => { if (res?.wallet) applyServerProfile({ uid: fb.user.uid, ...res.wallet }); })
      .catch((err) => toast(friendlyFirebaseError(err, db.settings.lang)));
  }

  function trySwap(a, b) {
    clearTimeout(hintTimer);
    pieces.querySelectorAll('.hinting').forEach((n) => n.classList.remove('hinting'));
    select(null);
    if (isCellLocked(a) || isCellLocked(b)) return false;
    if (game.beginAction(a, b)) {
      takeLife();
      if (a !== b) sound.play('swap');
      sound.vibrate(10);
      const now = performance.now();
      lockCell(a, SWAP_MS, now);
      if (a !== b) lockCell(b, SWAP_MS, now);
      const waitMs = flushFrames();
      schedulePump(a === b ? 0 : (waitMs || SWAP_MS));
      return true;
    }
    if (a !== b) {
      sound.play('swap', { pitch: 0.72, volume: 0.34 });
      if (animOn()) {
        for (const [x, y] of [[a, b], [b, a]]) {
          const d = `${((y % N) - (x % N)) * 25}% ${(Math.floor(y / N) - Math.floor(x / N)) * 25}%`;
          pieceNodes.get(game.cells[x].piece?.id)?.firstChild?.animate([{ translate: '0 0' }, { translate: d }, { translate: '0 0' }], { duration: 170 });
        }
      }
    }
    return false;
  }

  const cellAt = (e) => {
    const r = board.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * N), y = Math.floor(((e.clientY - r.top) / r.height) * N);
    return x >= 0 && x < N && y >= 0 && y < N ? y * N + x : null;
  };

  let down = null;
  board.addEventListener('pointerdown', (e) => {
    const i = cellAt(e);
    if (paused || finished || i === null || game.status !== 'playing') return;
    if (isCellLocked(i)) return;
    if (tool) {
      if (game.beginBooster(tool, i)) {
        spend(tool);
        const waitMs = flushFrames();
        schedulePump(waitMs || 0);
      }
      tool = null;
      hint.textContent = '';
      drawBoosters();
      return;
    }
    down = { i, x: e.clientX, y: e.clientY };
    try { board.setPointerCapture(e.pointerId); } catch { /* اختبارات بدون مؤشر حقيقي */ }
  });

  board.addEventListener('pointermove', (e) => {
    if (!down || paused || finished || game.status !== 'playing') return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    const threshold = Math.max(10, board.clientWidth / N / 3.4);
    if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return;
    const horizontal = Math.abs(dx) > Math.abs(dy), a = down.i;
    const r = Math.floor(a / N) + (horizontal ? 0 : Math.sign(dy)), c = (a % N) + (horizontal ? Math.sign(dx) : 0);
    down = null;
    if (r >= 0 && r < N && c >= 0 && c < N) trySwap(a, r * N + c);
  });

  board.addEventListener('pointerup', () => {
    if (!down || paused || finished || game.status !== 'playing') return;
    const { i } = down;
    down = null;
    if (isCellLocked(i)) return;
    const piece = game.cells[i].piece;
    if (selected !== null && selected !== i && game.adjacent(selected, i)) trySwap(selected, i);
    else if (piece?.special && game.movable(game.cells[i])) trySwap(i, i);
    else if (game.movable(game.cells[i])) { sound.play('click'); select(i); }
  });

  function spend(name) {
    takeLife();
    if (test) return;
    const fb = getFirebaseState();
    if (!fb.configured || !fb.user) return;
    consumeInGameItem('booster', name)
      .then((res) => { if (res?.wallet) applyServerProfile({ uid: fb.user.uid, ...res.wallet }); })
      .catch((err) => toast(friendlyFirebaseError(err, db.settings.lang)));
  }

  function drawBoosters() {
    boosters.replaceChildren(...['hammer', 'arrow', 'cannon', 'shuffle'].map((name) => {
      const have = p.boosters[name] || 0;
      return el('button', { class: `booster ${tool === name ? 'active' : ''} ${have ? '' : 'empty'}`, type: 'button', onclick: () => {
        if (paused || finished) return;
        sound.play('click');
        if (!have) return buyBooster(name);
        if (name === 'shuffle') {
          if (game.hasPending()) return;
          if (game.beginBooster('shuffle')) { spend(name); flushFrames(); }
          return;
        }
        tool = tool === name ? null : name;
        hint.textContent = tool ? `${t(name)} — ${t('pickTarget')}` : '';
        drawBoosters();
      } }, img(`boosters/${name}`, '', t(name)), el('i', {}, have ? String(have) : '+'), el('small', {}, t(name)));
    }));
  }

  function buyBooster(name) {
    const fb = getFirebaseState();
    if (!fb.configured || !fb.user) {
      toast(t('cloudNeedSignIn'));
      openAccount();
      return;
    }
    let busyBuy = false;
    modal(t(name), [el('p', {}, `🪙 ${CONFIG.prices[name]}`), btn(t('buy'), async () => {
      if (busyBuy) return;
      busyBuy = true;
      try {
        const res = await buyBoosterServer({ boosterKey: name });
        if (res?.wallet) applyServerProfile({ uid: fb.user.uid, ...res.wallet });
        closeAll();
        drawBoosters();
        toast(t('bought'));
      } catch (err) {
        toast(friendlyFirebaseError(err, db.settings.lang));
      } finally {
        busyBuy = false;
      }
    }, 'gold')]);
  }

  function exit(next) {
    clearTimeout(hintTimer);
    clearTimeout(pumpTimer);
    current = null;
    closeAll();
    onExit(next);
  }

  function pause() {
    paused = true;
    clearTimeout(pumpTimer);
    const m = modal(t('paused'), [
      btn(t('resume'), () => { paused = false; m.close(); if (game.hasPending()) schedulePump(60); }, 'gold'),
      btn(t('quit'), () => exit(), 'blue'),
    ], {
      onClose() { paused = false; if (game.hasPending()) schedulePump(60); },
    });
  }

  function end() {
    if (finished) return;
    clearTimeout(hintTimer);
    clearTimeout(pumpTimer);
    if (game.status === 'won') {
      finished = true;
      sound.play('win');
      const stars = game.moves >= level.moves * .3 ? 3 : game.moves >= level.moves * .1 ? 2 : 1;
      const coins = CONFIG.winCoins + game.moves * 5;
      let eventPts = 0;
      if (!test) {
        db.rescue = { level: n, count: 0 };
        if (n >= TOTAL_LEVELS) db.finishedAll = true;
        save();
        const fb = getFirebaseState();
        if (fb.configured && fb.user) {
          Promise.resolve(levelSessionId || ensureLevelSession())
            .then((sessionId) => {
              if (!sessionId) throw new Error('Level session unavailable.');
              return recordLevelResult({ level: n, won: true, stars, movesLeft: game.moves, sessionId }, winReqId);
            })
            .then((res) => { if (res?.wallet) applyServerProfile({ uid: fb.user.uid, ...res.wallet }); })
            .catch((err) => toast(friendlyFirebaseError(err, db.settings.lang)));
        }
        eventPts = awardEventPoints({ stars, moves: game.moves, ice: iceCleared() });
      }
      log(`win level ${n} stars ${stars}`);
      modal(t('victory'), [el('div', { class: 'stars' }, '★'.repeat(stars) + '☆'.repeat(3 - stars)), img('hud_elements/king', 'hero'), el('p', {}, `🪙 +${coins}`),
        eventPts ? el('p', { class: 'note' }, `⚡ +${eventPts} ${t('evPoints')}`) : null,
        n < TOTAL_LEVELS ? btn(t('next'), () => exit(n + 1), 'gold') : el('b', { class: 'soon-note' }, t('comingSoon')),
        btn(t('lobby'), () => exit(), 'blue')], { closable: false });
    } else {
      sound.play('lose');
      if (!test && !iceSent && iceCleared()) { iceSent = true; awardEventPoints({ won: false, stars: 0, moves: 0, ice: iceCleared() }); }
      finished = true;
      if (db.rescue.level !== n) db.rescue = { level: n, count: 0 };
      db.rescue.count += 1;
      const streak = db.rescue.count;
      const bonus = streak >= 3 ? ['rocketH', 'propeller', 'light'] : streak === 2 ? ['propeller', 'rocketH'] : [];
      save();
      const label = streak >= 3 ? t('rescue3') : streak === 2 ? t('rescue2') : t('rescue1');
      const m = modal(t('outMoves'), [
        img('ui_icons/icecube', 'hero'),
        el('b', { class: 'rescue' }, label),
        bonus.length ? el('div', { class: 'rescue-pieces' }, bonus.map((s) => img(SPECIAL_ART[s], '', s))) : null,
        btn(t('continue'), () => {
          m.close();
          finished = false;
          game.status = 'playing';
          game.addMoves(5);
          game.addSpecials(bonus);
          save();
          game.snap([], 'end');
          flushFrames();
          drawBoosters();
          armHint();
        }, 'gold'),
        btn(`🤝 ${t('coop')}`, () => { m.close(); exit(); import('./coop.js').then((mo) => mo.openCoop(n)); }, 'blue'),
        btn(t('retry'), () => exit(n), 'blue'),
        btn(t('giveUp'), () => exit(), 'blue'),
      ], { closable: false });
    }
  }

  const iceCount = () => game.cells.reduce((cnt, c) => cnt + (/^(ice|armored)/.test((c.over || c.block)?.type || '') ? 1 : 0), 0);
  const iceStart = iceCount();
  const iceCleared = () => Math.max(0, iceStart - iceCount());

  game.cells.forEach((c, i) => { if (!c.void) { const tile = el('div', { class: 'cell tile' }); pos(tile, i); tiles.append(tile); } });
  game.snap([], 'init');
  render(game.takeFrames().at(-1));
  drawBoosters();
  armHint();
  if (startPieces.length) {
    const specials = game.cells.filter((c) => c.piece?.special).map((c) => c.piece.id);
    sound.play('create');
    setTimeout(() => {
      specials.forEach((id, k) => {
        const node = pieceNodes.get(id);
        const gem = node?.firstChild;
        if (!gem) return;
        gem.animate([
          { transform: 'translateY(-320%) scale(.5)', opacity: 0, filter: 'brightness(2.4)' },
          { transform: 'translateY(0) scale(1.22)', opacity: 1, filter: 'brightness(1.9)', offset: .72 },
          { transform: 'translateY(0) scale(1)', opacity: 1, filter: 'brightness(1)' },
        ], { duration: 900, delay: k * 130, easing: 'cubic-bezier(.2,1.25,.35,1)', fill: 'both' });
        node.animate([{ filter: 'drop-shadow(0 0 0 #FBBF24)' }, { filter: 'drop-shadow(0 0 16px #FBBF24)' }, { filter: 'drop-shadow(0 0 0 #FBBF24)' }], { duration: 1100, delay: k * 130 });
      });
    }, 520);
  }
  current = {
    n,
    game,
    isCellLocked,
    trySwap,
    win() { if (game.hasPending()) return; game.status = 'won'; end(); },
    lose() { if (game.hasPending()) return; game.moves = 0; game.status = 'lost'; end(); },
  };
  return root;
}
