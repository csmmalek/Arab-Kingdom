import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CHEST_STATES,ChestAnimationController} from '../src/chest/ChestAnimationController.js';
import {RewardManager,presentationFromReceipt} from '../src/rewards/RewardManager.js';
import {inspectGLB} from '../tools/inspect-glb.mjs';
const owner='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222';
const chest=()=>({owner,requestId:id,source:'chest',itemId:'chest:royal',receipt:{requestId:id,itemId:'chest:royal',duplicate:false,rewards:{coins:3000,hammer:2,arrow:1}}});
test('cinematic visits all twelve states and cannot activate or claim twice',()=>{
 const seen=['IDLE'],c=new ChestAnimationController({onState:s=>seen.push(s)});assert.equal(c.claim(),false);assert.equal(c.activate(),true);assert.equal(c.activate(),false);
 for(let i=0;i<200;i++)c.update(50);assert.equal(c.state,'CELEBRATION');assert.equal(c.claim(),true);assert.equal(c.claim(),false);assert.deepEqual(seen,CHEST_STATES);
});
test('skip at each timed state reveals same presentation and never implicitly claims',()=>{
 for(const target of CHEST_STATES.slice(1,10)){
  const c=new ChestAnimationController();c.activate();while(c.state!==target)c.update(10);assert.equal(c.skip(),true);assert.equal(c.state,'CELEBRATION');c.update(10000);assert.equal(c.state,'CELEBRATION');
 }
});
test('pause/dispose/reduced motion and stalled frames are bounded',()=>{
 const c=new ChestAnimationController();c.activate();c.pause();c.update(9000);assert.equal(c.elapsed,0);c.resume();c.update(9000);assert.equal(c.state,'ACTIVATION');assert.equal(c.elapsed,100);c.dispose();assert.equal(c.skip(),false);assert.equal(c.claim(),false);
 const r=new ChestAnimationController({reducedMotion:true});r.activate();assert.equal(r.state,'REWARD_REVEAL');assert.throws(()=>new ChestAnimationController({timings:{SHAKE:-1}}));
});
test('existing receipts become immutable visual data without wallet changes',()=>{
 const input=chest(),original=JSON.stringify(input),d=presentationFromReceipt(input),m=new RewardManager(owner);assert.equal(m.begin(d),true);assert.equal(m.begin(d),false);assert.equal(m.dismiss(),d);assert.equal(m.begin(d),false);assert.equal(JSON.stringify(input),original);assert.equal(d.alreadyGranted,true);assert.ok(Object.isFrozen(d.rewards[0]));m.dispose();assert.throws(()=>m.begin(d));
});
test('reject mismatched, negative, arbitrary and cross-owner receipt data',()=>{
 for(const mutate of [v=>v.receipt.requestId=owner,v=>v.receipt.itemId='chest:snow',v=>v.receipt.rewards.coins=-1,v=>v.receipt.rewards.admin=1,v=>v.receipt.duplicate=undefined]){const input=chest();mutate(input);assert.throws(()=>presentationFromReceipt(input));}
 const input={owner,requestId:id,source:'cards',receipt:{uid:owner,requestId:id,operation:'pack',duplicate:false,cards:[1,4,6,7,72]}};assert.deepEqual(presentationFromReceipt(input).rewards.map(r=>r.rarity),['COMMON','RARE','EPIC','COMMON','EPIC']);input.receipt.uid=id;assert.throws(()=>presentationFromReceipt(input));
});
test('downloaded source is an actual animated GLB, with top/bottom tracks and no remote buffers',()=>{
 const file=fs.readFileSync(new URL('../assets/chests/source/quaternius-animated-chest.glb',import.meta.url)),r=inspectGLB(file);assert.equal(r.sha256,'bfb28f12b4e8bfddf998294d50609d4e2b773b7ababf3adbb682893f21039517');assert.equal(r.meshes,2);assert.equal(r.animations.length,4);assert.deepEqual(r.externalBuffers,[]);assert.ok(r.animations.find(a=>a.name==='Chest_Open').channels.some(c=>c.node==='Chest_Top'&&c.path==='rotation'&&c.keys>1));assert.throws(()=>inspectGLB(file.subarray(0,100)));
});
