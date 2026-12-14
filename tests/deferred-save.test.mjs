import test from 'node:test';
import assert from 'node:assert/strict';
import {deferredSave} from '../js/ui/deferred-save.js';
test('checkpoint writes coalesce outside pointer/render handlers and flush on exit',()=>{
 let callback,writes=0,cancels=0,state=1,saved;
 const save=deferredSave(()=>{writes++;saved=state;},{requestIdleCallback:fn=>{callback=fn;return 7;},cancelIdleCallback:id=>{assert.equal(id,7);cancels++;}});
 save.schedule();state=2;save.schedule();assert.equal(writes,0);callback();assert.equal(writes,1);assert.equal(saved,2);
 save.schedule();state=3;save.flush();assert.equal(writes,2);assert.equal(saved,3);assert.equal(cancels,1);
});
test('checkpoint fallback uses a delayed task and cancels it on flush',()=>{
 let delay,cancelled,writes=0;const save=deferredSave(()=>writes++,{setTimeout:(_,ms)=>{delay=ms;return 9;},clearTimeout:id=>{cancelled=id;}});save.schedule();assert.equal(writes,0);assert.equal(delay,200);save.flush();assert.equal(cancelled,9);assert.equal(writes,1);
});
