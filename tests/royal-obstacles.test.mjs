import test from 'node:test';
import assert from 'node:assert/strict';
import {ROYAL_OBSTACLES} from '../js/core/royal-obstacles.js';
import {generateLevel} from '../js/core/levels.js';
import {Game} from '../js/core/engine.js';
import {obstacleLook} from '../js/ui/obstacle-art.js';
import {recordReplay,replayPlayer} from '../js/core/replay.js';
import {verifyRound} from '../supabase/functions/verify-round/verify.js';
test('all 20 supplied obstacle families use every live stage then only the terminal burst on clear',()=>{
 assert.equal(Object.keys(ROYAL_OBSTACLES).length,20);
 for(const [type,def] of Object.entries(ROYAL_OBSTACLES)){
  const level={...generateLevel(1),blockers:[{type,r:3,c:3}],goals:[{type,count:1}]};const g=new Game(level,123);
  assert.match(obstacleLook(type),/-0.webp$/);
  for(let hit=0;hit<def.stages-1;hit++){
   const b=g.cells[27].block||g.cells[27].over;assert.ok(b,type);assert.equal(b.hp,def.stages-1-hit);
   assert.equal(obstacleLook(type,b.hp,b.max),`blockers/royal/${type}-${hit}.webp`);
   const ctx=g.newCtx();g.hitCell(27,'blast',ctx);g.hitCell(27,'blast',ctx);assert.equal(ctx.fx.filter(x=>x.type==='crack').length,1,'one hit per wave');
  }
  assert.equal(g.cells[27].block||g.cells[27].over,null,type);assert.equal(g.goals[0].left,0,type);
  assert.equal(obstacleLook(type,0,def.stages-1,true),`blockers/royal/${type}-${def.stages-1}.webp`);
 }
});
test('500 royal boards have reachable staged introductions, no overlapping or void obstacles and at most three goals',()=>{
 const seen=new Set();for(let n=1;n<=500;n++){
  const l=generateLevel(n,undefined,2);assert.deepEqual(l,generateLevel(n,undefined,2));const used=new Set(l.voids.map(([r,c])=>r*8+c));assert.ok(l.goals.length<=3);
  for(const b of l.blockers){const at=b.r*8+b.c;assert.ok(!used.has(at));used.add(at);seen.add(b.type);assert.ok(ROYAL_OBSTACLES[b.type].from<=n);}
  const g=new Game(l,123);assert.ok(g.possibleMoves().length>0,`level ${n}`);
 }
 assert.deepEqual([...seen].sort(),Object.keys(ROYAL_OBSTACLES).sort());
});
test('color box rejects wrong adjacent color and accepts golden lion matches and powerups',()=>{
 const g=new Game({...generateLevel(1),blockers:[{type:'colorbox',r:3,c:3}],goals:[{type:'colorbox',count:1}]},1),b=g.cells[27].block;
 assert.equal(g.damageBlocker(b,'adj',g.newCtx(),27,new Set(['diamond'])),false);assert.equal(b.hp,2);
 assert.equal(g.damageBlocker(b,'adj',g.newCtx(),27,new Set(['lion'])),true);assert.equal(b.hp,1);
 assert.equal(g.damageBlocker(b,'blast',g.newCtx(),27),true);assert.equal(g.goals[0].left,0);
});
test('royal ruleset replay is deterministic and cannot be used for a legacy server round',()=>{
 const g=new Game(generateLevel(54,undefined,2),123,2),r=recordReplay(g,{level:54,seed:123});let limit=100;
 while(g.status==='playing'&&limit--){g.swap(...g.possibleMoves()[0]);g.frames=[];}
 const data=r.export();assert.equal(data.ruleset,2);const p=replayPlayer(data);while(p.next()){}assert.ok(p.verified());
 assert.equal(verifyRound(data,{level:54,seed:123,light_power:2,ruleset:2}).won,g.status==='won');assert.throws(()=>verifyRound(data,{level:54,seed:123,light_power:2}),/UNAUTHORIZED_RULESET/);
});
