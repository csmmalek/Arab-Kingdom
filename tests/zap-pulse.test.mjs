import test from 'node:test';
import assert from 'node:assert/strict';
import {zapPulse,zapArrival,zapRelease,FX_TIME} from '../js/ui/fx-timeline.js';
const fx={from:27,to:[2,13,18]};
test('lightning is a transient pulse to one target, never retained connections',()=>{
 assert.equal(zapPulse(fx,0),null);
 assert.equal(zapPulse(fx,FX_TIME.charge+50).target,2);
 assert.equal(zapPulse(fx,zapArrival(0)).target,13);
 assert.equal(zapPulse(fx,zapArrival(1)).target,18);
 assert.equal(zapPulse(fx,zapArrival(2)),null);
 assert.equal(zapPulse(fx,zapRelease(fx)-1),null);
});
test('pulse fades before changing target; combo reveal timings are ordered',()=>{
 assert.equal(zapPulse(fx,FX_TIME.charge+75).reach,1);
 assert.ok(zapPulse(fx,FX_TIME.charge+95).opacity<.3);
 assert.ok(zapArrival(0)<zapArrival(1));assert.ok(zapArrival(2)<zapRelease(fx));
});
test('large light-helper chains retain individual ordered arrivals within bounded targeting time',()=>{
 const f={from:0,to:Array.from({length:64},(_,i)=>i)},before=structuredClone(f);
 assert.ok(zapRelease(f)<=1860);let previous=0;
 for(let i=0;i<63;i++){const at=zapArrival(i,f);assert.ok(at>previous);assert.ok(at<=zapRelease(f));previous=at;}
 assert.deepEqual(f,before);
});
