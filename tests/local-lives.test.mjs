import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lifeState,spendLife} from '../js/core/local-lives.js';
const now=1800000000000,period=25*60000;
test('local hearts debit and survive repeated reads',()=>{let s=lifeState(null,now);for(let i=0;i<5;i++){s=spendLife(s,now);assert.equal(s.count,4-i);}assert.equal(spendLife(s,now),null);assert.equal(lifeState(s,now+period-1).count,0);assert.equal(lifeState(s,now+period).count,1);assert.equal(lifeState(s,now+10*period).count,5);});
test('heart regeneration preserves partial time and clamps malformed state',()=>{const s=lifeState({count:1,at:now-period-1000},now);assert.equal(s.count,2);assert.equal(s.next,period-1000);assert.equal(lifeState({count:100,at:now},now).count,5);assert.equal(lifeState({count:-2,at:now+100},now).count,0);});
