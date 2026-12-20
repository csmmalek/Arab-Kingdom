import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PIECE_ART,pieceAsset} from '../js/config/piece-art.js';
import {COLORS} from '../js/core/defs.js';
test('all saved engine colors map to user PNG assets without changing replay IDs',()=>{
 assert.deepEqual(Object.keys(PIECE_ART),COLORS);
 for(const id of COLORS){for(const suffix of ['', '.svg','.webp','.png'])assert.equal(pieceAsset(`match3_gems/${id}${suffix}`),PIECE_ART[id]);const png=fs.readFileSync(new URL(`../assets/${PIECE_ART[id]}`,import.meta.url));assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.ok(PIECE_ART[id].startsWith('pieces-user-royal/'));}
});
test('ice, helper art and non-piece assets remain unchanged',()=>{
 for(const path of ['match3_gems/ice1','match3_gems/ice2','match3_gems/rocket','boosters/propeller','new-boosters/light.png'])assert.equal(pieceAsset(path),path);
 assert.ok(fs.readFileSync(new URL('../assets/pieces-kenney/LICENSE.md',import.meta.url),'utf8').includes('CC0 1.0 Universal'));
});
test('retired reference pieces stay outside the next package and victory uses the shared mapping',async()=>{
 const{excludedWebPath}=await import('../tools/web-package-policy.mjs');for(const id of COLORS)assert.equal(excludedWebPath(`assets/gameplay/${id}.webp`),true);
 const victory=fs.readFileSync('js/ui/victory.js','utf8');assert.ok(!victory.includes('gameplay/lion.webp'));assert.ok(victory.includes("img('match3_gems/lion'"));
});

test('web pieces match the extracted user art byte for byte and preserve color meanings',()=>{
 const mapping={lion:'gold',hexagon:'green',diamond:'blue',pearl:'red',crown:'purple'};
 for(const [id,name] of Object.entries(mapping)){assert.equal(PIECE_ART[id],`pieces-user-royal/${name}.png`);assert.deepEqual(fs.readFileSync(`assets/${PIECE_ART[id]}`),fs.readFileSync(`unity/ArabKingdom/Assets/ArabKingdom/Resources/RoyalArt/${name}.png`));}
});
