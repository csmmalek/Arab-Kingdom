import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {inspectGLB} from '../tools/inspect-glb.mjs';import {GLTFLoader} from '../js/vendor/three/GLTFLoader.js';import * as T from '../js/vendor/three/three.module.min.js';
import {MODEL_FILES} from '../src/chest/model-manifest.js';
import {CHEST_PROFILES,RARITIES} from '../src/chest/profiles.js';import {CardAnimationController} from '../src/cards/CardAnimationController.js';
test('six actual derivative GLBs have open, close and functional lock clips with separate body and top',async()=>{
 assert.equal(Object.keys(MODEL_FILES).length,6);assert.equal(Object.keys(CHEST_PROFILES).length,6);assert.equal(Object.keys(RARITIES).length,5);
 for(const [id,v] of Object.entries(MODEL_FILES)){
  const b=fs.readFileSync(new URL('../assets/chests/'+v.file,import.meta.url)),r=inspectGLB(b);assert.equal(r.bytes,v.bytes);assert.equal(r.sha256,v.sha256);assert.deepEqual(r.animations.map(a=>a.name).sort(),['AK_Unlock','Chest_Close','Chest_Open']);assert.equal(r.externalBuffers.length,0);
  const g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');const m=new T.AnimationMixer(g.scene),a=m.clipAction(g.animations.find(a=>a.name==='Chest_Open'));a.play();a.paused=true;m.update(0);g.scene.updateMatrixWorld(true);
  const top=g.scene.getObjectByName('Chest_Top'),before=top.quaternion.clone();a.time=.75;m.update(0);assert.ok(top.quaternion.angleTo(before)>.4,id);assert.ok(g.scene.getObjectByName('Chest_Bottom'));assert.ok(g.scene.getObjectByName('AKLock'));
  const unlock=m.clipAction(g.animations.find(a=>a.name==='AK_Unlock'));unlock.play();unlock.paused=true;m.update(0);const lock=g.scene.getObjectByName('AKLock'),q=lock.quaternion.clone();unlock.time=.42;m.update(0);assert.ok(lock.quaternion.angleTo(q)>1,id);
 }
});
test('all eleven new OGG recordings have pinned sources and verified bytes',()=>{
 const files=JSON.parse(fs.readFileSync(new URL('../assets/sounds/manifest.json',import.meta.url)));assert.equal(files.length,11);
 for(const f of files){const b=fs.readFileSync(new URL('../'+f.file,import.meta.url));assert.equal(b.toString('ascii',0,4),'OggS');assert.equal(b.length,f.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),f.sha256);assert.equal(f.license,'CC0-1.0');assert.ok(f.download.startsWith('https://api.github.com/'));}
});
test('card queue and flip remain bounded and do not grant inventory',()=>{const c=new CardAnimationController();assert.equal(c.next(1),false);assert.equal(c.flip(),true);assert.equal(c.flip(),false);assert.ok(c.update(99)<=1);assert.equal(c.next(5),true);assert.equal(c.index,1);assert.equal(c.flipped,false);});
