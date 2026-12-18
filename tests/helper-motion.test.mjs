import test from 'node:test';
import assert from 'node:assert/strict';
import {propellerPose,propellerFrames} from '../js/ui/helper-motion.js';
test('flight starts at origin and lands exactly on damage target',()=>{
 for(const [x,y] of [[200,100],[-200,-100],[0,0],[0,300]]){
  const a=propellerPose(0,x,y),b=propellerPose(1,x,y);
  assert.equal(a.x,0);assert.equal(a.y,0);assert.equal(b.x,x);assert.ok(Math.abs(b.y-y)<1e-10);assert.ok(Math.abs(b.bank)<1e-10);
  const frames=propellerFrames(x,y);assert.equal(frames.length,31);assert.equal(frames.at(-1).offset,1);
  assert.ok(frames.every(f=>!f.transform.includes('NaN')));
 }
});
test('flight has anticipation, lift and directional bank without overshooting',()=>{
 assert.equal(propellerPose(.1,200,0).x,0);
 assert.ok(propellerPose(.5,200,0).y<0);
 assert.ok(propellerPose(.5,200,0).bank>0);
 assert.ok(propellerPose(.5,-200,0).bank<0);
 for(let k=0;k<=100;k++)assert.ok(propellerPose(k/100,200,0).x<=200);
});
test('revised flight keeps restrained lift, bank and scale, with shadow following ground path',()=>{
 for(let k=0;k<=100;k++){
  const p=propellerPose(k/100,300,0);assert.ok(Math.abs(p.y)<=18);assert.ok(Math.abs(p.bank)<=5);assert.ok(p.scale<=1.05);assert.equal(p.groundY,0);
 }
 const shadows=propellerFrames(300,100,true);assert.equal(shadows.length,31);assert.ok(shadows.every(f=>f.transform.includes('scale(')));
});
