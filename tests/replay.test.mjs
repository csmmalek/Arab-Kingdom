import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../js/core/engine.js';
import {generateLevel} from '../js/core/levels.js';
import {recordReplay,replayPlayer,readReplay,replayFingerprint,MAX_REPLAY_ACTIONS} from '../js/core/replay.js';
function move(game){
 for(let a=0;a<64;a++)for(const b of [a+1,a+8])if(b<64&&(b!==a+1||Math.floor(a/8)===Math.floor(b/8))&&game.validSwap(a,b))return [a,b];
 throw Error('No legal move');
}
function round(level=1,seed=123){
 const game=new Game(generateLevel(level),seed),recorder=recordReplay(game,{level,seed});
 let limit=100;while(game.status==='playing'&&limit--){game.swap(...move(game));game.frames=[];}
 assert.notEqual(game.status,'playing');return {game,recorder,raw:recorder.export()};
}
test('recording and deterministic step playback match actual engine outcomes across regions',()=>{
 for(const level of [1,101,201,301,401]){
  const {game,raw}=round(level);assert.ok(raw);const player=replayPlayer(raw);
  while(player.next()){}assert.equal(player.verified(),true);assert.equal(replayFingerprint(player.game),replayFingerprint(game));
 }
});
test('initial specials, tools and rescue moves/specials reproduce exact results',()=>{
 const seed=456,level=7,initial=['rocketH'],game=new Game(generateLevel(level),seed);game.addSpecials(initial);
 const recorder=recordReplay(game,{level,seed,initial});game.booster('hammer',0);game.addMoves(5);game.addSpecials(['light']);
 let count=0;while(game.status==='playing'&&count++<100){game.swap(...move(game));game.frames=[];}
 assert.notEqual(game.status,'playing');const raw=recorder.export();assert.ok(raw);assert.ok(raw.actions.some(a=>a.kind==='addMoves'));
 const player=replayPlayer(raw);while(player.next()){}assert.equal(player.verified(),true);
});
test('failed engine moves are not recorded, disposer restores methods and export is bounded',()=>{
 const game=new Game(generateLevel(1),7),original=game.swap,recorder=recordReplay(game,{level:1,seed:7});
 game.swap(0,63);for(let i=0;i<=MAX_REPLAY_ACTIONS;i++)game.addMoves(1);
 assert.equal(recorder.export(),null);recorder.dispose();assert.equal(game.swap,original);assert.equal(recorder.export(),null);recorder.dispose();
});
test('replay input rejects invalid version, cells, methods, seed and long arrays; fingerprint detects tampering',()=>{
 const {raw}=round();assert.ok(raw);
 for(const changes of [{version:999},{seed:-1},{actions:[{kind:'swap',args:[-1,900]}]},{actions:[{kind:'constructor',args:[]}]},{actions:Array(MAX_REPLAY_ACTIONS+1).fill({kind:'addMoves',args:[1]})},{initial:['invalid']},{fingerprint:'no'}])assert.equal(readReplay({...raw,...changes}),null);
 const changed={...raw,fingerprint:'00000000'},player=replayPlayer(changed);while(player.next()){}assert.equal(player.verified(),false);
});
