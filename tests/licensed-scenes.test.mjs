import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {licensedSceneEvidence,SCENE_PATHS} from '../tools/licensed-scene-evidence.mjs';
import {ESTATE_ZONES} from '../js/core/estate-scene.js';
import {GARDEN_TASKS} from '../js/core/garden.js';
test('all eight generated scene paths now have exact licensed-composition evidence and bounded files',()=>{
 const rows=licensedSceneEvidence();assert.equal(rows.size,8);for(const path of SCENE_PATHS){const row=rows.get(path);assert.ok(row);assert.ok(row.bytes>1000&&row.bytes<500000);const bytes=fs.readFileSync(path);assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.deepEqual(row.size,path.includes('palace-home')?[900,1200]:[672,900]);}
 assert.deepEqual(ESTATE_ZONES.map(x=>x.id),GARDEN_TASKS.map(x=>x.id));assert.equal(JSON.parse(fs.readFileSync('release/gate.json')).hold,true);
});
test('licensed restyle keeps original source attribution in shipped scene folder',()=>{
 assert.match(fs.readFileSync('assets/scenes/LICENSED-SCENES.md','utf8'),/compositions/);assert.match(fs.readFileSync('assets/scenes/UPSTREAM-GLITCH-README.md','utf8'),/logo and trademark/);assert.match(fs.readFileSync('assets/scenes/LICENSED-SCENES.md','utf8'),/not.*all asset provenance/);
});
