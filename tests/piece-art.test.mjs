import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PIECE_ART,pieceAsset} from '../js/config/piece-art.js';
import {COLORS} from '../js/core/defs.js';
test('all saved engine colors map to reference WebP assets including legacy extensions',()=>{
 assert.deepEqual(Object.keys(PIECE_ART),COLORS);
 for(const id of COLORS){for(const suffix of ['', '.svg','.webp','.png'])assert.equal(pieceAsset(`match3_gems/${id}${suffix}`),PIECE_ART[id]);const png=fs.readFileSync(new URL(`../assets/${PIECE_ART[id]}`,import.meta.url));assert.equal(png.toString('ascii',0,4),'RIFF');assert.equal(png.toString('ascii',8,12),'WEBP');}
});
test('ice, helper art and non-piece assets remain unchanged',()=>{
 for(const path of ['match3_gems/ice1','match3_gems/ice2','match3_gems/rocket','boosters/propeller','new-boosters/light.png'])assert.equal(pieceAsset(path),path);
 assert.ok(fs.readFileSync(new URL('../assets/pieces-kenney/LICENSE.md',import.meta.url),'utf8').includes('CC0 1.0 Universal'));
});
