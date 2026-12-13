import test from 'node:test';
import assert from 'node:assert/strict';
import {freshJournal,recordJourney} from '../js/core/journal.js';
import {claimLocalDaily,seasonProgress,readLocalWallet} from '../js/core/local-rewards.js';
const now=Date.UTC(2026,11,10),r={id:'r1',level:1,won:true,stars:3,movesLeft:5,local:true};
test('first local win grants saved coins once; replay and cloud outcomes cannot mint more local currency',()=>{
 let j=recordJourney(freshJournal(),r,now);assert.equal(j.wallet.coins,575);
 j=recordJourney(j,{...r,id:'r2'},now);assert.equal(j.wallet.coins,575);assert.equal(j.season.points,50);
 j=recordJourney(j,{...r,id:'r3',level:2,local:false},now);assert.equal(j.wallet.coins,575);
});
test('season has 50 point tiers; only one per-level local credit each month and month rollover is isolated',()=>{
 let j=freshJournal();for(let i=1;i<=100;i++)j=recordJourney(j,{...r,id:`win${i}`,level:i},now);
 assert.equal(seasonProgress(j.season,now).tier,50);assert.equal(j.season.points,5000);
 j=recordJourney(j,{...r,id:'next-month'},Date.UTC(2027,0,1));assert.equal(j.season.points,50);assert.equal(j.wallet.coins,8000);
});
test('local daily gift deduplicates by UTC day and survives wallet sanitization',()=>{
 let w=readLocalWallet();assert.equal(claimLocalDaily(w,now),true);assert.equal(w.coins,600);w=readLocalWallet(w);assert.equal(claimLocalDaily(w,now),false);assert.equal(claimLocalDaily(w,now+86400000),true);assert.equal(w.coins,700);
});
