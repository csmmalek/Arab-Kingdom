import test from 'node:test';
import assert from 'node:assert/strict';
import {freshJournal,readJournal,recordJourney,journeySummary,ACHIEVEMENTS} from '../js/core/journal.js';
const win=(id,won=true)=>({id,level:1,won,stars:won?3:0,movesLeft:won?4:0});
test('completed-round streak persists, deduplicates, resets on loss and keeps personal best',()=>{
 let s=freshJournal();const wallet=structuredClone(s.wallet);
 for(let i=0;i<5;i++)s=recordJourney(s,win(`win-${i}`));
 assert.deepEqual(s.streak,{current:5,best:5});assert.deepEqual(recordJourney(s,win('win-4')),s);
 s=readJournal(JSON.parse(JSON.stringify(s)));assert.equal(journeySummary(s).bestStreak,5);
 const title=ACHIEVEMENTS.find(a=>a.id==='streak5');assert.ok(journeySummary(s)[title.metric]>=title.target);
 s=recordJourney(s,win('loss',false));assert.deepEqual(s.streak,{current:0,best:5});s=recordJourney(s,win('next'));assert.deepEqual(s.streak,{current:1,best:5});assert.deepEqual(s.wallet,wallet);
});
test('old saves migrate without inventing an unknown historical win order or trusting malformed streaks',()=>{
 const s=recordJourney(freshJournal(),win('a'));delete s.streak;
 assert.deepEqual(readJournal(s).streak,{current:0,best:0});
 for(const streak of [{current:4,best:1},{current:-1,best:1},{current:10,best:10},{current:NaN,best:0}])assert.deepEqual(readJournal({...s,streak}).streak,{current:0,best:0});
});
