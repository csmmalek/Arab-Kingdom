import test from 'node:test';
import assert from 'node:assert/strict';
import {COMPANIONS,RELICS,expeditionState,equipExpedition} from '../js/core/expedition.js';
import {freshJournal,recordJourney,readJournal} from '../js/core/journal.js';
import {freshGarden,gardenWin,buildGarden,GARDEN_TASKS} from '../js/core/garden.js';
import {Game} from '../js/core/engine.js';
import {generateLevel} from '../js/core/levels.js';
import {bestMove} from '../js/core/ally.js';
function journal(wins,mastered=0){let j=freshJournal();for(let i=0;i<wins;i++)j=recordJourney(j,{id:`round-${i}`,level:i+1,won:true,stars:i<mastered?3:1,movesLeft:3});return j;}
function garden(stage){let g=freshGarden();for(let i=1;i<=11;i++)g=gardenWin(g,i);for(const task of GARDEN_TASKS.slice(0,stage))g=buildGarden(g,task.id).state;return g;}
test('local expedition unlocks use existing wins/mastery and ordered palace stages, never wallet fields',()=>{
 const initial=expeditionState(freshJournal(),freshGarden());assert.equal(initial.companion.id,'scout');assert.equal(initial.relic,null);
 assert.equal(initial.companions.filter(c=>c.unlocked).length,1);
 assert.equal(expeditionState(journal(10),garden(2)).companions.find(c=>c.id==='warden').unlocked,true);
 assert.equal(expeditionState(journal(5,5),garden(4)).companions.find(c=>c.id==='sage').unlocked,true);
 assert.equal(expeditionState(journal(1),garden(6)).relics.filter(r=>r.unlocked).length,3);
 assert.equal(COMPANIONS.length,3);assert.equal(RELICS.length,3);
});
test('equipping locked/unknown items fails; saved equipment survives recording another round',()=>{
 const initial=freshJournal();assert.equal(equipExpedition(initial,freshGarden(),'companion','warden').ok,false);
 assert.equal(equipExpedition(initial,freshGarden(),'relic','crown').ok,false);assert.equal(equipExpedition(initial,freshGarden(),'coins','9999').ok,false);
 const equipped=equipExpedition(journal(10),garden(6),'companion','warden');assert.equal(equipped.ok,true);
 const relic=equipExpedition(equipped.state,garden(6),'relic','crown');assert.equal(relic.ok,true);
 const next=recordJourney(relic.state,{id:'new-round',level:11,won:false,stars:0,movesLeft:0});assert.deepEqual(next.loadout,{companion:'warden',relic:'crown'});
 assert.equal(equipExpedition(next,garden(6),'relic','').state.loadout.relic,'');assert.equal('gems' in next,false);
});
test('malformed old loadouts migrate safely; unlocks are rechecked against current progress',()=>{
 assert.deepEqual(readJournal({version:1,levels:{},receipts:[],loadout:{companion:'<script>',relic:'bad'}}).loadout,{companion:'scout',relic:''});
 const raw={...freshJournal(),loadout:{companion:'sage',relic:'crown'}};const safe=expeditionState(raw,freshGarden());assert.equal(safe.companion.id,'scout');assert.equal(safe.relic,null);
});
test('existing helper advice is deterministic, legal and cannot consume board RNG or change game state',()=>{
 for(const n of [1,110,210,310,410]){
  const game=new Game(generateLevel(n),6789),before=JSON.stringify({cells:game.cells,moves:game.moves,goals:game.goals,rng:game.rng.state(),frames:game.frames});
  const move=bestMove(game);assert.ok(move);assert.equal(game.validSwap(...move)||move[0]===move[1],true);assert.deepEqual(bestMove(game),move);
  assert.equal(JSON.stringify({cells:game.cells,moves:game.moves,goals:game.goals,rng:game.rng.state(),frames:game.frames}),before);
 }
});
