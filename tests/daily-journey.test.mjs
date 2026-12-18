import test from 'node:test';
import assert from 'node:assert/strict';
import {freshJournal,readJournal,recordJourney,dailyJourney} from '../js/core/journal.js';
const day=Date.UTC(2026,11,10,23,59),result={id:'a',level:1,won:true,stars:3,movesLeft:5};
test('daily goals share existing journal result deduplication and preserve UTC boundaries',()=>{
 let state=recordJourney(freshJournal(),result,day);state=recordJourney(state,result,day);
 assert.deepEqual(dailyJourney(state,day).tasks.map(t=>t.value),[1,1,3]);
 assert.equal(state.days['2026-12-10'].attempts,1);
 state=recordJourney(state,{...result,id:'b',won:false,stars:0},day);
 assert.equal(dailyJourney(state,day).tasks[0].done,true);assert.equal(state.days['2026-12-10'].wins,1);
 assert.deepEqual(dailyJourney(state,day+60000).tasks.map(t=>t.value),[0,0,0]);
 assert.equal(dailyJourney(state,day).resetAt,Date.UTC(2026,11,11));
});
test('daily journal retains seven days, validates malformed counters and migrates old journal',()=>{
 let state=freshJournal();for(let i=0;i<20;i++)state=recordJourney(state,{...result,id:`day-${i}`},day+i*86400000);
 assert.equal(Object.keys(state.days).length,7);
 assert.deepEqual(readJournal({version:1,levels:{},receipts:[]}).days,{});
 const bad=readJournal({version:1,levels:{},receipts:[],days:{'2026-12-10':{attempts:1,wins:2,stars:6},'2026-02-30':{attempts:1,wins:1,stars:2}}});assert.deepEqual(bad.days,{});
 assert.deepEqual(recordJourney(state,{...result,id:'invalid-time'},NaN),state);
});
test('daily goals never alter difficulty/wallets and completion is cosmetic',()=>{
 let state=freshJournal();for(let i=0;i<3;i++)state=recordJourney(state,{...result,id:`victory-${i}`},day);
 assert.equal(dailyJourney(state,day).complete,true);assert.equal('coins' in state,false);assert.equal('gems' in state,false);
 assert.equal(dailyJourney(state,NaN),null);
});
