// لاعب آلي لقياس صعوبة كل مرحلة
import { Game } from '../js/core/engine.js';

export function botMove(game) {
  const moves = game.possibleMoves();
  const wanted = new Set(game.goals.filter((g) => g.left > 0).map((g) => g.type));
  let best = moves[0], score = -1;
  for (const [a, b] of moves) {
    let s = game.rng() * 2 + Math.floor(a / 8) * 0.2;
    for (const i of [a, b]) {
      const p = game.cells[i].piece;
      if (p?.special) s += a === b ? 5 : 8;
    }
    if (a !== b) {
      game.swapPieces(a, b);
      for (const g of game.findMatches()) {
        s += g.cells.size + (game.specialFor(g) ? 6 : 0);
        for (const i of g.cells) {
          if (wanted.has(g.color)) s += 2;
          if (game.cells[i].over) s += 4;
          if (game.cells[i].piece.key) s += 8;
          for (const j of [i - 1, i + 1, i - 8, i + 8]) {
            const t = game.cells[j]?.block;
            if (t) s += wanted.has(t.type) ? 3 : 1;
          }
        }
      }
      game.swapPieces(a, b);
    }
    if (s > score) { score = s; best = [a, b]; }
  }
  return best;
}

export function play(level, seed, limit = level.moves) {
  const game = new Game({ ...level, moves: limit }, seed);
  while (game.status === 'playing') {
    const m = botMove(game);
    if (!m || !game.swap(...m)) return { game, stuck: true };
    game.takeFrames();
  }
  return { game, used: limit - game.moves };
}
