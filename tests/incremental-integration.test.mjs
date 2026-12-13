import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,N} from '../js/core/engine.js';
import {createCascadeClock} from '../js/core/cascade-clock.js';
import {checkpoint,restoreCheckpoint} from '../js/core/checkpoint.js';
import {generateLevel} from '../js/core/levels.js';
import {recordReplay,replayPlayer} from '../js/core/replay.js';
const level={id:1,seed:1,moves:20,colors:['lion','hexagon','diamond','pearl','crown'],voids:[],blockers:[],goals:[{type:'lion',count:999}],keys:0,specials:[]};
function board(){const g=new Game(level);for(const c of g.cells)c.piece={id:g.nextId++,color:level.colors[((c.i%N)+2*Math.floor(c.i/N))%5],special:null};g.frames=[];return g;}
const set=(g,r,c,color,special=null)=>Object.assign(g.cells[r*N+c].piece,{color,special});
test('second accepted hammer after a published wave breaks remaining ice rather than consuming a tool without damage',()=>{
 const g=board();g.cells[27].piece=null;g.cells[27].block={id:g.nextId++,type:'ice2',hp:2,max:2};
 assert.equal(g.beginBooster('hammer',27),true);g.stepCascade();g.stepCascade();assert.equal(g.cells[27].block.hp,1);
 assert.equal(g.beginBooster('hammer',27),true);g.stepCascade();assert.equal(g.cells[27].block,null);
});
test('stable region swap is applied while another region has pending falls',()=>{
 const g=board();set(g,5,0,'lion');set(g,5,1,'lion');set(g,4,2,'lion');set(g,6,5,'pearl');set(g,6,6,'pearl');set(g,5,7,'pearl');
 g.beginAction(4*N+2,5*N+2);g.stepCascade();assert.equal(g.stepCascade(),'fall');assert.equal(g._pending.phase,'cascade');
 const id=g.cells[5*N+7].piece.id;assert.equal(g.beginAction(5*N+7,6*N+7),true);assert.equal(g.cells[6*N+7].piece.id,id);assert.equal(g.stepCascade(),'clear');assert.equal(g._pending.turnsToClose,2);
 let limit=500;while(g.hasPending()&&limit--)g.stepCascade();assert.ok(limit>0);assert.equal(g.turn,2);assert.ok(g.cells.every(c=>c.piece));
});
test('new swap scheduling never shortens existing falling-region barrier',()=>{
 const c=createCascadeClock();c.reserve(283);c.swap(145);assert.equal(c.due('resolveSwap',0),145);assert.equal(c.due('gravity',145),283);c.reserve(240);assert.equal(c.due('cascade',160),283);c.reserve(470);assert.equal(c.due('cascade',283),470);
});
test('special plus ordinary creates a new light helper and activates the old TNT',()=>{
 const g=board();set(g,5,0,'lion');set(g,5,1,'lion');set(g,5,2,'diamond','tnt');set(g,5,3,'lion');set(g,5,4,'lion');set(g,4,2,'lion');g.swap(4*N+2,5*N+2);
 assert.ok(g.frames.some(f=>f.fx.some(x=>x.type==='create'&&x.special==='light')));assert.ok(g.frames.some(f=>f.fx.some(x=>x.type==='blast'&&x.radius===2)));assert.ok(g.cells.some(c=>c.piece?.special==='light'));
});
test('mid-action checkpoint restores pending sets and resolves to identical board/RNG',()=>{
 const g=board();g.beginBooster('hammer',27);const raw=checkpoint(g,'owner',true),restored=restoreCheckpoint(raw,'owner');assert.ok(restored);assert.ok(restored.game.hasPending());
 while(g.hasPending())g.stepCascade();while(restored.game.hasPending())restored.game.stepCascade();assert.deepEqual(restored.game.cells,g.cells);assert.equal(restored.game.rng.state(),g.rng.state());
 assert.equal(restoreCheckpoint({...raw,pending:{...raw.pending,phase:'bad'}},'owner'),null);
});
test('incremental action and step sequence still supports deterministic terminal replays',()=>{
 const g=new Game(generateLevel(1),42),r=recordReplay(g,{level:1,seed:42});g.beginBooster('hammer',0);while(g.hasPending())g.stepCascade();
 while(g.status==='playing'){const [a,b]=g.possibleMoves()[0];g.beginAction(a,b);while(g.hasPending())g.stepCascade();g.frames=[];}
 const raw=r.export();assert.ok(raw);assert.ok(raw.actions.some(a=>a.kind==='stepCascade'));const p=replayPlayer(raw);while(p.next()){}assert.equal(p.verified(),true);
});
