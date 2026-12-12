import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GARDEN_TASKS,freshGarden,gardenWin,buildGarden,readGarden} from '../js/core/garden.js';
import {gardenScene} from '../js/ui/garden-scene.js';
test('garden has no free currency; first win only and strict ordered construction',()=>{
 let s=freshGarden();assert.equal(buildGarden(s,'clear').status,'funds');
 assert.equal(buildGarden(s,'gate').status,'order');
 s=gardenWin(s,1);assert.equal(s.stars,1);assert.deepEqual(gardenWin(s,1),s);
 const result=buildGarden(s,'clear');assert.equal(result.status,'ok');assert.equal(result.state.stars,0);assert.equal(s.stars,1);
 assert.equal(buildGarden(result.state,'clear').status,'order');
});
test('all six restorations persist and do not modify any cloud wallet',()=>{
 let s=freshGarden();for(let n=1;n<=11;n++)s=gardenWin(s,n);
 for(const task of GARDEN_TASKS){const result=buildGarden(s,task.id);assert.equal(result.status,'ok');s=result.state;assert.deepEqual(readGarden(JSON.parse(JSON.stringify(s))),s);}
 assert.equal(s.stars,0);assert.equal(s.completed.length,6);assert.equal(buildGarden(s,'gate').status,'order');
});
test('invalid saves and rewards cannot create local stars',()=>{
 for(const value of [null,{}, {...freshGarden(),stars:100},{...freshGarden(),stars:-1}])assert.deepEqual(readGarden(value),freshGarden());
 for(const n of [0,-1,501,1.2,NaN,'1'])assert.deepEqual(gardenWin(freshGarden(),n),freshGarden());
});
test('every stage has distinct original SVG artwork, water appears only when restored',()=>{
 const scenes=Array.from({length:7},(_,n)=>gardenScene(n));assert.equal(new Set(scenes).size,7);
 assert.ok(!scenes[3].includes('class="garden-water"'));assert.ok(scenes[4].includes('class="garden-water"'));
 for(const scene of scenes){assert.ok(scene.startsWith('<svg'));assert.ok(!/<script|<image|href=/.test(scene));}
});
