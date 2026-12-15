import test from 'node:test';
import assert from 'node:assert/strict';
import {KINGDOMS,campaignFrontier,kingdomForLevel,kingdomProgress} from '../js/core/kingdoms.js';
import {kingdomScene} from '../js/ui/kingdom-scene.js';
import {freshJournal,readJournal,recordJourney,journeySummary,ACHIEVEMENTS} from '../js/core/journal.js';
test('five kingdoms partition existing 500 levels without gaps or overlaps',()=>{
 assert.equal(KINGDOMS.length,5);
 for(let n=1;n<=500;n++){assert.equal(KINGDOMS.filter(k=>n>=k.from&&n<=k.to).length,1);assert.ok(kingdomForLevel(n));}
 assert.equal(kingdomForLevel(101).id,'desert');
});
test('local map uses contiguous completion and never skips holes or trusts duplicates',()=>{
 assert.equal(campaignFrontier([1,1,3,500,-1,0,'2']),2);
 assert.equal(kingdomProgress(KINGDOMS[1],[101,102]).unlocked,false);
 const wins=Array.from({length:100},(_,i)=>i+1);
 assert.equal(campaignFrontier(wins),101);assert.equal(kingdomProgress(KINGDOMS[1],wins).unlocked,true);
 assert.equal(kingdomProgress(KINGDOMS[0],wins).won,100);
 assert.equal(campaignFrontier(Array.from({length:500},(_,i)=>i+1)),500);
});
test('region scenes are distinct original vector environments without active or remote content',()=>{
 const scenes=KINGDOMS.map(kingdomScene);assert.equal(new Set(scenes).size,5);
 for(const s of scenes){assert.match(s,/<svg/);assert.doesNotMatch(s,/<script|<foreignObject|<image|href=|onload=/i);}
});
test('journal records valid outcomes idempotently and keeps bests when replayed',()=>{
 const r={id:'round-1',level:1,won:true,stars:3,movesLeft:10};
 const empty=freshJournal(),s=recordJourney(empty,r);
 assert.deepEqual(journeySummary(s),{attempts:1,wins:1,mastered:1,bestStars:3,currentStreak:1,bestStreak:1});
 assert.deepEqual(recordJourney(s,r),s);assert.deepEqual(empty,freshJournal());
 const replay=recordJourney(s,{...r,id:'round-2',stars:1,movesLeft:2});
 const loss=recordJourney(replay,{...r,id:'round-3',won:false,stars:0,movesLeft:0});
 assert.deepEqual(loss.levels[1],{attempts:3,wins:2,bestStars:3,bestMoves:10});
 assert.ok(ACHIEVEMENTS.every(a=>Number.isInteger(a.target)&&a.target>0));
});
test('journal rejects malformed input, isolates records, and bounds storage',()=>{
 let state=freshJournal();
 const r={id:'round',level:1,won:true,stars:2,movesLeft:2};
 for(const invalid of [{...r,level:501},{...r,level:0},{...r,id:'<script>'},{...r,stars:4},{...r,movesLeft:NaN},{...r,won:false,stars:3}])assert.deepEqual(recordJourney(state,invalid),state);
 assert.deepEqual(readJournal({version:100}),state);
 const bad=readJournal({version:1,levels:{'999':{attempts:1,wins:1,bestStars:3,bestMoves:2}},receipts:[]});assert.deepEqual(bad,state);
 for(let i=0;i<300;i++)state=recordJourney(state,{...r,id:`r${i}`});
 assert.equal(state.receipts.length,256);assert.equal(state.levels[1].attempts,300);
 const other=recordJourney(state,{...r,id:'other',level:2});assert.equal(state.levels[2],undefined);assert.equal(other.levels[2].wins,1);
});
