import { Game, N } from '../core/engine.js';
import { generateLevel, TOTAL_LEVELS } from '../core/levels.js';
import { BLOCKERS } from '../core/defs.js';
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

const SPECIAL_ART = { rocketH: 'match3_gems/rocket', rocketV: 'match3_gems/rocket', propeller: 'boosters/propeller', tnt: 'boosters/tnt', light: 'match3_gems/lightball' };
const BLOCK_ART = { ice1: 'match3_gems/ice1', ice2: 'match3_gems/ice2', snow: 'hud_elements/snow' };
const art = (type) => BLOCK_ART[type] || `blockers/${type}`;
const blockArt = (b) => (b.type === 'tray' ? `blockers/tray${Math.max(1, Math.min(3, b.hp))}` : art(b.type));
export const goalArt = (type) => type === 'key' ? 'blockers/key' : type === 'tray' ? 'blockers/tray3' : BLOCKERS[type] ? art(type) : `match3_gems/${type}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export let current = null; // لاختبار المراحل من لوحة المشرف

export function startLevel(n, { onExit, test = false, startPieces = [], free = false }) {
  const level = generateLevel(n, db.overrides.levels?.[n]);
  const game = new Game(level, (Date.now() % 1e9) ^ level.seed);
  if (startPieces.length) game.addSpecials(startPieces);
  const p = me();
  let busy = false, selected = null, tool = null, hintTimer = 0, finished = false, iceSent = false, started = false;

  const board = el('div', { class: 'board', dir: 'ltr' });
  const tiles = el('div', { class: 'layer' }), pieces = el('div', { class: 'layer' }), blocks = el('div', { class: 'layer' }), fxl = el('div', { class: 'layer fx' });
  board.append(tiles, pieces, blocks, fxl);
  const movesNum = el('b', {}, String(game.moves));
  const goalBox = el('div', { class: 'goal-list' });
  const hint = el('div', { class: 'hintline', 'aria-live': 'polite' });
  const boosters = el('div', { class: 'boosters' });
  const root = el('section', { class: 'screen game' },
    el('header', { class: 'game-head' },
      el('div', { class: 'level-tag' }, `${t('level')} ${n}`),
      el('div', { class: 'goals' }, el('small', {}, t('goals')), goalBox),
      el('div', { class: 'moves' }, el('small', {}, t('moves')), movesNum)),
    el('div', { class: 'board-wrap' }, board), hint,
    el('footer', { class: 'game-foot' }, btn('', pause, 'icon pausebtn', { 'aria-label': t('paused') }), boosters));

  const pos = (node, i) => { node.style.transform = `translate(${(i % N) * 100}%, ${Math.floor(i / N) * 100}%)`; };
  const pieceNodes = new Map();

  function renderGoals(goals) {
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
        const drops = frame.kind === 'fall' || frame.kind === 'init';
        node = el('div', { class: 'cell piece' });
        pos(node, drops ? (i % N) - N : i);
        if (frame.kind === 'init') {
          node.style.transitionDelay = `${Math.floor(i / N) * 55 + (i % N) * 22}ms`;
        }
        pieces.append(node);
        pieceNodes.set(piece.id, node);
        if (drops) node.getBoundingClientRect();
      }
      if (node.dataset.look !== look) {
        node.dataset.look = look;
        const pic = img(piece.special ? SPECIAL_ART[piece.special] : `match3_gems/${piece.color}`, `gem ${piece.special || ''}`, piece.special || piece.color);
        node.replaceChildren(pic, ...(piece.key ? [img('blockers/key', 'keymark', 'key')] : []));
      }
      if (node.dataset.at !== String(i)) {
        const landed = node.dataset.at !== undefined;
        node.dataset.at = i;
        pos(node, i);
        if (landed && (frame.kind === 'fall' || frame.kind === 'init')) node.firstChild?.animate([{ scale: '1 1' }, { scale: '1.14 .84', offset: .7 }, { scale: '1 1' }], { duration: 430, easing: 'ease-out' });
        if (frame.kind === 'init' && node.style.transitionDelay) setTimeout(() => { node.style.transitionDelay = ''; }, 1400);
      }
    });
    for (const [id, node] of pieceNodes) if (!alive.has(id)) { pieceNodes.delete(id); node.classList.add('pop'); setTimeout(() => node.remove(), 180); }

    blocks.replaceChildren();
    frame.cells.forEach((cell, i) => {
      const b = cell.block || cell.over;
      if (!b) return;
      if (b.type === 'giant' && b.anchor !== i) return;
      const closed = b.type !== 'gate' || b.closed;
      const node = el('div', { class: `cell blocker b-${b.type} ${closed ? '' : 'open'}`, title: BLOCKERS[b.type][db.settings.lang === 'en' ? 'en' : 'ar'] }, img(blockArt(b), '', b.type));
      if (b.max > 1 && !['ice2', 'tray'].includes(b.type)) node.append(el('i', { class: 'hp' }, String(b.hp)));
      if (b.type === 'giant') { node.style.left = `${(i % N) * 12.5}%`; node.style.top = `${Math.floor(i / N) * 12.5}%`; }
      else pos(node, i);
      blocks.append(node);
    });
  }

  function particles(i) {
    if (!animOn()) return;
    const count = maxParticles();
    for (let k = 0; k < count; k++) {
      const dot = el('i', { class: `shard ${k % 2 ? 'gold' : ''}`, style: `left:${(i % N) * 12.5 + 6}%;top:${Math.floor(i / N) * 12.5 + 6}%` });
      fxl.append(dot);
      const a = (k / count) * 6.28 + Math.random();
      dot.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * 30}px,${Math.sin(a) * 30}px) scale(.2)`, opacity: 0 }], { duration: 420, easing: 'ease-out' }).onfinish = () => dot.remove();
    }
  }
  function effects(list) {
    const flash = (css, ms = 320) => { const n = el('div', { class: 'flash', style: css }); fxl.append(n); n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms }).onfinish = () => n.remove(); };
    let shake = false;
    for (const f of list) {
      if (f.type === 'pop') { particles(f.cell); sound.play('match'); }
      else if (f.type === 'crack') { particles(f.cell); sound.play('crack'); }
      else if (f.type === 'create') sound.play('create');
      else if (f.type === 'row') { flash(`left:0;width:100%;top:${f.r * 12.5}%;height:12.5%`); sound.play('rocket'); shake = true; }
      else if (f.type === 'col') { flash(`top:0;height:100%;left:${f.c * 12.5}%;width:12.5%`); sound.play('rocket'); shake = true; }
      else if (f.type === 'blast') { const r = Math.floor(f.cell / N), c = f.cell % N, d = f.radius * 2 + 1; flash(`left:${(c - f.radius) * 12.5}%;top:${(r - f.radius) * 12.5}%;width:${d * 12.5}%;height:${d * 12.5}%;border-radius:50%`, 420); sound.play('blast'); sound.vibrate(40); shake = true; }
      else if (f.type === 'zap') { f.to.forEach((i) => flash(`left:${(i % N) * 12.5}%;top:${Math.floor(i / N) * 12.5}%;width:12.5%;height:12.5%;border-radius:50%`, 450)); sound.play('blast'); }
      else if (f.type === 'fly') {
        const prop = el('div', { class: 'cell flyer' }, img('boosters/propeller', 'gem'));
        fxl.append(prop);
        const at = (i) => `translate(${(i % N) * 100}%, ${Math.floor(i / N) * 100}%)`;
        prop.animate([{ transform: at(f.from) }, { transform: at(f.to) }], { duration: 380, easing: 'ease-in-out' }).onfinish = () => prop.remove();
        sound.play('rocket');
      } else if (f.type === 'shuffle') toast(t('shuffled'));
    }
    if (shake) board.animate([{ translate: '0 0' }, { translate: '3px -2px' }, { translate: '-3px 2px' }, { translate: '0 0' }], { duration: 140 });
  }
  async function run() {
    busy = true;
    for (const frame of game.takeFrames()) {
      if (!root.isConnected) return;
      effects(frame.fx);
      render(frame);
      await wait({ init: 950, swap: 250, clear: 280, fall: 500, transform: 470, shuffle: 540 }[frame.kind] ?? 60);
    }
    busy = false;
    drawBoosters();
    armHint();
    if (game.status !== 'playing') end();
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
    select(null);
    if (game.swap(a, b)) { takeLife(); sound.play('swap'); sound.vibrate(); run(); }
    else if (a !== b) {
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
  board.addEventListener('pointerdown', (e) => {
    const i = cellAt(e);
    if (busy || i === null || game.status !== 'playing') return;
    if (tool) {
      if (game.booster(tool, i)) { spend(tool); run(); }
      tool = null; hint.textContent = ''; drawBoosters();
      return;
    }
    down = { i, x: e.clientX, y: e.clientY };
    board.setPointerCapture(e.pointerId);
  });
  board.addEventListener('pointermove', (e) => {
    if (!down || busy) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < board.clientWidth / N / 3) return;
    const horizontal = Math.abs(dx) > Math.abs(dy), a = down.i;
    const r = Math.floor(a / N) + (horizontal ? 0 : Math.sign(dy)), c = (a % N) + (horizontal ? Math.sign(dx) : 0);
    down = null;
    if (r >= 0 && r < N && c >= 0 && c < N) trySwap(a, r * N + c);
  });
  board.addEventListener('pointerup', () => {
    if (!down || busy) return;
    const { i } = down;
    down = null;
    const piece = game.cells[i].piece;
    if (selected !== null && selected !== i && game.adjacent(selected, i)) trySwap(selected, i);
    else if (piece?.special && selected === i) trySwap(i, i);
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
        if (busy) return;
        sound.play('click');
        if (!have) return buyBooster(name);
        if (name === 'shuffle') { if (game.booster('shuffle')) { spend(name); run(); } return; }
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

  function exit(next) { clearTimeout(hintTimer); current = null; closeAll(); onExit(next); }

  function pause() {
    const m = modal(t('paused'), [
      btn(t('resume'), () => m.close(), 'gold'),
      btn(t('quit'), () => exit(), 'blue'),
    ]);
  }

  function end() {
    if (finished) return;
    clearTimeout(hintTimer);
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
          run();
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
    n, game,
    win() { if (busy) return; game.status = 'won'; end(); },
    lose() { if (busy) return; game.moves = 0; game.status = 'lost'; end(); },
  };
  return root;
}
