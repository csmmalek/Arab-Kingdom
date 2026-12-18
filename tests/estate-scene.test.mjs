import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ESTATE_ZONES,estateLayers,estateStage} from '../js/core/estate-scene.js';
import {GARDEN_TASKS} from '../js/core/garden.js';
test('detailed scene reuses all six existing restoration steps without a save migration',()=>{
 assert.deepEqual(ESTATE_ZONES.map(z=>z.id),GARDEN_TASKS.map(t=>t.id));
 for(let n=0;n<=6;n++)assert.equal(estateLayers(n).length,n);
 assert.equal(estateStage(-1),0);assert.equal(estateStage(99),6);assert.equal(estateStage(NaN),0);assert.equal(estateStage('6'),0);
});
test('restoration masks are bounded and final gate reveals the complete restored image',()=>{
 for(const z of ESTATE_ZONES)for(const r of [...z.rects,...(z.exclude||[])]){
  assert.equal(r.length,4);assert.ok(r.every(Number.isFinite));assert.ok(r.every(v=>v>=0&&v<=1));assert.ok(r[0]+r[2]<=1.001&&r[1]+r[3]<=1.001);
 }
 assert.deepEqual(ESTATE_ZONES.at(-1).rects,[[0,0,1,1]]);
 for(const state of ['restored','ruined']){const b=readFileSync(new URL(`../assets/estate/palace-${state}.webp`,import.meta.url));assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');assert.ok(b.length<500000);}
});
