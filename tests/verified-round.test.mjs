import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyRound} from '../supabase/functions/verify-round/verify.js';
import {Game} from '../js/core/engine.js';
import {generateLevel} from '../js/core/levels.js';
import {recordReplay} from '../js/core/replay.js';
function round(seed=123){const g=new Game(generateLevel(1),seed),r=recordReplay(g,{level:1,seed});let limit=100;while(g.status==='playing'&&limit--){let done=false;for(let a=0;a<64&&!done;a++)for(const b of [a,a+1,a+8])if(b<64&&(a===b||b!==a+1||Math.floor(a/8)===Math.floor(b/8))&&g.validSwap(a,b)){g.swap(a,b);done=true;break;}assert.ok(done);g.frames=[];}return {g,replay:r.export()};}
test('edge verifier recomputes actual stars/status and rejects wrong session seed/level/tampering',()=>{const {g,replay}=round(),meta={level:1,seed:123};assert.ok(replay);const result=verifyRound(replay,meta);assert.equal(result.won,g.status==='won');assert.deepEqual(result.tools,{hammer:0,arrow:0,cannon:0,shuffle:0});assert.throws(()=>verifyRound(replay,{...meta,seed:124}));assert.throws(()=>verifyRound(replay,{...meta,level:2}));assert.throws(()=>verifyRound({...replay,fingerprint:'00000000'},meta));});
test('edge verifier refuses injected helpers and rescue moves before granting any reward',()=>{const {replay}=round();assert.throws(()=>verifyRound({...replay,initial:['light']},{level:1,seed:123}));for(const action of [{kind:'addMoves',args:[5]},{kind:'addSpecials',args:[['light']]}])assert.throws(()=>verifyRound({...replay,actions:[action,...replay.actions]},{level:1,seed:123}),/UNAUTHORIZED_ACTION/);});
