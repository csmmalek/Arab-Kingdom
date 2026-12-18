// Read-only current-ruleset campaign review. Never rewrites move tables or server rules.
import assert from 'node:assert/strict';import {mkdirSync,writeFileSync} from 'node:fs';
import {generateLevel,TOTAL_LEVELS} from '../js/core/levels.js';import {Game} from '../js/core/engine.js';import {bestMove} from '../js/core/ally.js';import {BLOCKERS} from '../js/core/defs.js';
const seeds=Math.min(100,Math.max(1,Number(process.argv[2])||3)),rows=[],structural=[],only=process.argv[3]?new Set(process.argv[3].split(',').map(Number)):null;
for(let n=1;n<=TOTAL_LEVELS;n++){
 // Legacy layouts are checked too: existing replays must retain their rules.
 for(const ruleset of [1,2]){
  const level=generateLevel(n,undefined,ruleset),g=new Game(level,n*104729+91),seen=new Set(),counts={};
  assert.ok(level.moves>0&&level.moves<=34);assert.ok(level.goals.length>0);assert.ok(g.possibleMoves().length>0,`no initial move ${n}/${ruleset}`);
  assert.equal(g.cells.filter(c=>c.piece?.key).length,level.keys,`missing key ${n}/${ruleset}`);
  for(const c of g.cells)for(const b of [c.block,c.over])if(b&&!seen.has(b.id)){seen.add(b.id);counts[b.type]=(counts[b.type]||0)+1;}
  for(const goal of level.goals){assert.ok(Number.isInteger(goal.count)&&goal.count>0);if(BLOCKERS[goal.type])assert.ok((counts[goal.type]||0)>=goal.count,`goal absent ${n}/${ruleset}/${goal.type}`);}
  structural.push({level:n,ruleset});
 }
 if(only&&!only.has(n))continue;
 let wins=0,stuck=0;const movesLeft=[];
 for(let seed=0;seed<seeds;seed++){
  const g=new Game(generateLevel(n,undefined,2),n*77777+seed);let turns=0;
  while(g.status==='playing'){
   const move=bestMove(g);if(!move||!g.swap(...move)){stuck++;break;}g.takeFrames();assert.ok(++turns<=35,`unbounded turns ${n}`);
  }
  if(g.status==='won'){wins++;movesLeft.push(g.moves);}
 }
 rows.push({level:n,moves:generateLevel(n,undefined,2).moves,seeds,wins,stuck,movesLeft});
}
const summary={ruleset:2,levels:rows.length,seeds,structuralLayouts:structural.length,zeroSampleWins:rows.filter(r=>!r.wins).map(r=>r.level),stuck:rows.reduce((s,r)=>s+r.stuck,0),sampleWins:rows.reduce((s,r)=>s+r.wins,0),note:'Deterministic heuristic bot samples; NOT human win probability or proof of impossibility. No campaign rules changed.'};
mkdirSync('.arena',{recursive:true});writeFileSync(only?'.arena/campaign-review-focused.json':'.arena/campaign-review.json',JSON.stringify({summary,rows},null,2));console.log(JSON.stringify(summary));
