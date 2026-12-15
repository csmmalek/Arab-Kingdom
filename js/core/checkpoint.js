// نسخة جولة محلية؛ ليست برهانًا موثوقًا لنتيجة أونلاين.
import { BLOCKERS, SPECIALS } from './defs.js';
import { Game } from './engine.js';
import {TOTAL_LEVELS} from './levels.js';
import { makeRng } from './rng.js';
export function checkpoint(game, owner, started) {
  return JSON.parse(JSON.stringify({ version: 1, owner, started, at: Date.now(), level: game.level,
    pending:game._pending?{...game._pending,ctx:{...game._pending.ctx,hit:[...game._pending.ctx.hit],keep:[...game._pending.ctx.keep]}}:null,
    state: { lightPower:game.lightPower===2?2:1,cells: game.cells, goals: game.goals, moves: game.moves, turn: game.turn,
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
    const state = JSON.parse(JSON.stringify(s));if(state.lightPower!==undefined&&![1,2].includes(state.lightPower))return null;state.lightPower=state.lightPower===2?2:1;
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
    if(data.pending){
      const p=data.pending,c=p.ctx,cell=n=>Number.isInteger(n)&&n>=0&&n<64,ids=a=>Array.isArray(a)&&a.length<=4096&&a.every(n=>Number.isSafeInteger(n)&&n>=0),cells=a=>Array.isArray(a)&&a.length<=4096&&a.every(cell);
      if(!['resolveSwap','clear','gravity','cascade'].includes(p.phase)||!Number.isInteger(p.turnsToClose)||p.turnsToClose<0||p.turnsToClose>100||!Number.isInteger(p.chain)||p.chain<0||p.chain>61||!cells(p.preferred)||!Array.isArray(p.pendingSwaps)||p.pendingSwaps.length>64||p.pendingSwaps.some(s=>!cell(s.a)||!cell(s.b))||!c||!ids(c.hit)||!ids(c.keep)||!cells(c.cleared)||!cells(c.nodes)||!cells(c.transformQueue)||!Array.isArray(c.queue)||c.queue.length>4096||c.queue.some(q=>!cell(q.i)||![...SPECIALS,'powder'].includes(q.special))||!Array.isArray(c.fx)||c.fx.length>4096)return null;
      for(const f of c.fx){if(!f||!['pop','crack','row','col','blast','fly','zap','create','shuffle'].includes(f.type))return null;if(f.cell!==undefined&&!cell(f.cell))return null;if(f.from!==undefined&&!cell(f.from))return null;if(f.type==='zap'&&!cells(f.to))return null;if(f.type==='fly'&&!cell(f.to))return null;}
      game._pending={...p,ctx:{...c,hit:new Set(c.hit),keep:new Set(c.keep)}};
    }
    Object.assign(game, state); game.rng = makeRng(data.rng); game.frames = [];
    return { game, started: !!data.started };
  } catch { return null; }
}
