// Heuristic smoke test, NOT a proof of solvability or human difficulty.
import assert from 'node:assert/strict';
import {BossGame,BOSSES,bossVitals} from '../js/core/bosses.js';
import {makeRng} from '../js/core/rng.js';
function clone(game){
 const copy=new BossGame(game.boss,1);
 Object.assign(copy,structuredClone(Object.fromEntries(['cells','goals','moves','turn','nextId','keysLeft','status','glazeBroken'].map(k=>[k,game[k]]))));
 copy.rng=makeRng(game.rng.state());copy.frames=[];return copy;
}
function score(g){
 const v=bossVitals(g.cells,g.boss);
 return (g.boss.health-v.hp)*110+(g.boss.armor*3-v.armor)*100+(g.status==='won'?10000:0)+g.cells.filter(c=>c.piece?.special).reduce((n,c)=>n+(c.piece.special==='light'?12:c.piece.special==='tnt'?7:4),0)-g.cells.filter(c=>c.over&&c.over.type!=='armored').length;
}
let successes=0;
for(const b of BOSSES){
 const game=new BossGame(b,123);
 let turns=0;
 while(game.status==='playing'&&turns++<b.moves){
  const moves=game.possibleMoves();assert.ok(moves.length,'engine always offers a move');
  let best=null,bestScore=-Infinity;
  for(const move of moves){const sim=clone(game);sim.swap(...move);const s=score(sim);if(s>bestScore){bestScore=s;best=move;}}
  assert.ok(game.swap(...best));game.takeFrames();
 }
 if(game.status==='won')successes++;
 console.log(JSON.stringify({boss:b.id,seed:123,status:game.status,movesLeft:game.moves,...bossVitals(game.cells,b)}));
}
assert.ok(successes>=3,'at least three of five fixed-seed greedy smoke encounters should be winnable');
console.log(`Heuristic fixed-seed smoke: ${successes}/5 wins; not a human balance guarantee`);
