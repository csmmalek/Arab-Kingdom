// نسخة جولة محلية؛ ليست برهانًا موثوقًا لنتيجة أونلاين.
import { BLOCKERS, SPECIALS } from './defs.js';
import { Game } from './engine.js';
import {TOTAL_LEVELS} from './levels.js';
import { makeRng } from './rng.js';
export function checkpoint(game, owner, started) {
  return JSON.parse(JSON.stringify({ version: 1, owner, started, at: Date.now(), level: game.level,
    state: { cells: game.cells, goals: game.goals, moves: game.moves, turn: game.turn,
      nextId: game.nextId, keysLeft: game.keysLeft, status: game.status, glazeBroken: !!game.glazeBroken }, rng: game.rng.state() }));
}
export function restoreCheckpoint(data, owner) {
  try {
    if (data?.version !== 1 || data.owner !== owner || !Number.isSafeInteger(data.rng) || data.rng < 0 || data.rng > 0xffffffff) return null;
    const s = data.state;
    if (!Array.isArray(s?.cells) || s.cells.length !== 64 || !Array.isArray(s.goals) || !s.goals.length ||
      !['playing', 'won', 'lost'].includes(s.status) || !Number.isSafeInteger(s.moves) || s.moves < 0 || s.moves > 1000 ||
      !Number.isSafeInteger(s.nextId) || s.nextId < 1 || !Number.isSafeInteger(s.turn) || s.turn < 0 ||
      !Number.isInteger(data.level?.id) || data.level.id < 1 || data.level.id > TOTAL_LEVELS) return null;
    if (s.goals.some(g => !g || typeof g.type !== 'string' || !Number.isInteger(g.left) || g.left < 0 || !Number.isInteger(g.count) || g.count < 1)) return null;
    const game = new Game(data.level, 1);
    const state = JSON.parse(JSON.stringify(s));
    // الصخرة 2×2 تشترك في كائن واحد؛ JSON يفك هذا الربط، لذا نعيده.
    const shared = new Map();
    for (const [i, cell] of state.cells.entries()) {
      if (cell.i !== i || typeof cell.void !== 'boolean') return null;
      if (cell.piece && (!Number.isSafeInteger(cell.piece.id) || (!data.level.colors.includes(cell.piece.color) || (cell.piece.special && !SPECIALS.includes(cell.piece.special))))) return null;
      for (const slot of ['block', 'over']) if (cell[slot]) {
        const obj = cell[slot];
        if (!BLOCKERS[obj.type] || !Number.isSafeInteger(obj.id) || !Number.isInteger(obj.hp) || obj.hp < 1 || !Number.isInteger(obj.max) || obj.hp > obj.max) return null;
        const key = `${slot}:${obj.id}`;
        if (shared.has(key)) cell[slot] = shared.get(key); else shared.set(key, obj);
      }
    }
    Object.assign(game, state); game.rng = makeRng(data.rng); game.frames = [];
    return { game, started: !!data.started };
  } catch { return null; }
}
