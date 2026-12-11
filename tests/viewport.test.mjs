import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mountViewport} from '../js/ui/viewport.js';
test('visual viewport follows keyboard height, restores and disposes listeners',()=>{
 const values=new Map(),classes=new Set();
 const vv=new EventTarget();vv.height=844;
 const win=new EventTarget();Object.assign(win,{visualViewport:vv,innerHeight:844,requestAnimationFrame:fn=>setTimeout(fn,0),cancelAnimationFrame:clearTimeout});
 const doc=new EventTarget();Object.assign(doc,{activeElement:{matches:()=>true},documentElement:{style:{setProperty:(k,v)=>values.set(k,v),removeProperty:k=>values.delete(k)},classList:{toggle:(k,on)=>on?classes.add(k):classes.delete(k),remove:k=>classes.delete(k)}}});
 const dispose=mountViewport(win,doc);assert.equal(values.get('--app-height'),'844px');assert.equal(classes.size,0);
 vv.height=420;dispose();const stop=mountViewport(win,doc);assert.equal(values.get('--app-height'),'420px');assert.ok(classes.has('keyboard-open'));
 stop();assert.equal(values.size,0);assert.equal(classes.size,0);
});
