import test from 'node:test';
import assert from 'node:assert/strict';
import {BossGame,BOSSES,bossLevel,bossVitals,readBossRecord,markBossVictory} from '../js/core/bosses.js';
import {Game} from '../js/core/engine.js';
import {generateLevel} from '../js/core/levels.js';
const armorCells=g=>g.cells.filter(c=>c.over?.type==='armored');
function stripArmor(g){for(const c of armorCells(g))while(c.over)g.damageBlocker(c.over,'blast',g.newCtx(),c.i);}
test('guardians use existing game engine with bounded, distinct encounter definitions',()=>{
 assert.equal(BOSSES.length,5);assert.equal(new Set(BOSSES.map(b=>b.id)).size,5);
 for(const b of BOSSES){const g=new BossGame(b,77);assert.ok(g instanceof Game);assert.equal(g.cells.length,64);assert.equal(g.moves,b.moves);assert.ok(g.possibleMoves().length);assert.equal(armorCells(g).length,b.armor);assert.equal(bossVitals(g.cells,b).hp,b.health);}
});
test('armor shields the shared core; blasts counter armor and exposed core once per wave',()=>{
 const b=BOSSES[0],g=new BossGame(b,1),core=g.cells[27].block,ctx=g.newCtx();
 assert.equal(g.damageBlocker(core,'blast',ctx,27),false);assert.equal(core.hp,b.health);
 const armor=armorCells(g)[0];g.damageBlocker(armor.over,'blast',g.newCtx(),armor.i);assert.equal(armor.over.hp,1);
 stripArmor(g);assert.equal(bossVitals(g.cells,b).phase,'exposed');
 const wave=g.newCtx();g.damageBlocker(core,'blast',wave,27);g.damageBlocker(core,'blast',wave,28);assert.equal(core.hp,b.health-2);
 g.damageBlocker(core,'adj',g.newCtx(),27);assert.equal(core.hp,b.health-3);
});
test('core defeat completes goals, stops attacks and wins through existing checkEnd',()=>{
 const b=BOSSES[0],g=new BossGame(b,2);stripArmor(g);
 while(g.cells[27].block)g.damageBlocker(g.cells[27].block,'blast',g.newCtx(),27);
 assert.equal(bossVitals(g.cells,b).phase,'defeated');assert.equal(g.checkEnd(),'won');
 const count=g.cells.filter(c=>c.over&&c.over.type!=='armored').length;
 g.turn=2;g.endTurn();assert.equal(g.cells.filter(c=>c.over&&c.over.type!=='armored').length,count);
});
test('summoned hazards are bounded and do not consume specials, keys or existing armor',()=>{
 const b=BOSSES[0],g=new BossGame(b,3),specials=g.cells.filter(c=>c.piece?.special).map(c=>[c.i,c.piece.special]);
 for(let i=0;i<24;i++)g.endTurn();
 assert.ok(g.cells.filter(c=>c.over&&c.over.type!=='armored').length<=2);
 assert.equal(armorCells(g).length,b.armor);
 for(const [i,special] of specials){assert.equal(g.cells[i].piece.special,special);assert.equal(g.cells[i].over,null);}
 assert.ok(g.takeFrames().some(f=>f.fx.some(x=>x.type==='bossPulse')));
});
test('rage phase telegraphs two-move cadence; final move does not summon hazards',()=>{
 const b=BOSSES[0],g=new BossGame(b,10);stripArmor(g);
 while(g.cells[27].block.hp>b.health/2)g.damageBlocker(g.cells[27].block,'blast',g.newCtx(),27);
 assert.equal(bossVitals(g.cells,b).phase,'enraged');g.snap([],'end');assert.equal(g.frames.at(-1).boss.nextPulse,2);
 g.moves=0;g.turn=1;g.endTurn();assert.equal(g.cells.filter(c=>c.over).length,0);
});
test('boss encounters are deterministic and never modify campaign definitions or records',()=>{
 const level=generateLevel(10),before=JSON.stringify(level);
 for(const b of BOSSES){
  const a=new BossGame(b,123),c=new BossGame(b,123);
  for(let turn=0;turn<8&&a.status==='playing';turn++){
   const move=a.possibleMoves()[0];assert.ok(move);assert.equal(a.swap(...move),c.swap(...move));
   assert.deepEqual(a.cells,c.cells);assert.equal(a.moves,c.moves);a.takeFrames();c.takeFrames();
  }
  assert.equal(bossLevel(b).goals.length,2);
 }
 assert.equal(JSON.stringify(level),before);
 const original=readBossRecord(null),saved=markBossVictory(original,BOSSES[0].id);
 assert.deepEqual(original.defeated,[]);assert.deepEqual(markBossVictory(saved,BOSSES[0].id),saved);assert.deepEqual(markBossVictory(saved,'unknown'),saved);
 assert.equal(readBossRecord({version:1,defeated:['fake',BOSSES[0].id,BOSSES[0].id]}).defeated.length,1);
});
