import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {WEB_ROOT_FILES} from '../tools/web-package-policy.mjs';
const base='art-review/abbasid/',manifest=JSON.parse(fs.readFileSync(base+'manifest.json','utf8'));
test('external review parts retain exact hashes and immutable original-source references',()=>{
 assert.equal(manifest.status,'review-only-not-shipped');assert.equal(manifest.license,'CC0-1.0');assert.equal(manifest.items.length,10);const names=new Set();
 for(const item of manifest.items){assert.ok(!names.has(item.name));names.add(item.name);assert.match(item.blob,/^[a-f0-9]{40}$/);assert.match(item.sourceSha256,/^[a-f0-9]{64}$/);assert.ok(item.sourceUrl.startsWith(`https://github.com/tinyspeck/glitch-locations/blob/${manifest.sourceCommit}/source/abbasid/`));assert.equal(createHash('sha256').update(fs.readFileSync(item.file)).digest('hex'),item.sha256);assert.ok(item.size.every(x=>Number.isInteger(x)&&x>0));}
 assert.match(fs.readFileSync(base+'UPSTREAM-README.md','utf8'),/CC0 1.0 Universal License/);
});
test('art review is isolated from shipped runtime and cannot complete the release gate',()=>{
 assert.ok(!WEB_ROOT_FILES.some(p=>p.startsWith('art-review')));
 for(const file of ['index.html','js/config/piece-art.js','tools/prepare-web.mjs'])assert.doesNotMatch(fs.readFileSync(file,'utf8'),/art-review\/abbasid/);
 const gate=JSON.parse(fs.readFileSync('release/gate.json'));assert.equal(gate.hold,true);assert.equal(gate.requirements.find(x=>x.id==='external-art').status,'pending');
 for(const state of ['ruined','restored']){const bytes=fs.readFileSync(`${base}courtyard-${state}.webp`);assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');}
});
