import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BOOSTER_ART,boosterAsset} from '../js/config/booster-art.js';
test('all board powers and supported tools share user art across legacy aliases',()=>{
 const expected={'rocket-h':'rocketH','rocket-v':'rocketV',propeller:'propeller',barrel:'tnt',light:'light'};
 for(const [name,id] of Object.entries(expected))for(const ext of ['png','webp'])assert.equal(boosterAsset(`new-boosters/${name}.${ext}`),BOOSTER_ART[id]);
 for(const id of ['hammer','tnt','propeller'])for(const ext of ['','.png','.svg','.webp'])assert.equal(boosterAsset(`boosters/${id}${ext}`),BOOSTER_ART[id]);
 for(const asset of Object.values(BOOSTER_ART))assert.deepEqual(fs.readFileSync(`assets/${asset}`),fs.readFileSync(`unity/ArabKingdom/Assets/ArabKingdom/Resources/RoyalArt/${asset.split('/').pop()}`));
});
test('unrelated and layered resources are not incorrectly aliased',()=>{
 for(const path of ['new-boosters/propeller-body.webp','new-boosters/propeller-rotor.webp','boosters/cannon','boosters/arrow','boosters/shuffle','blockers/tnt','new-boosters/light.png.extra','match3_gems/ice1'])assert.equal(boosterAsset(path),path);
});
test('DOM and canvas use the same art resolver; full raster does not get an unrelated rotor',()=>{
 assert.match(fs.readFileSync('js/ui/dom.js','utf8'),/boosterAsset\(pieceAsset\(path\)\)/);
 const canvas=fs.readFileSync('js/ui/hero-canvas.js','utf8');assert.match(canvas,/src=A\(src.slice/);
 const flight=fs.readFileSync('js/ui/booster-fx.js','utf8');assert.match(flight,/img\('new-boosters\/propeller.webp', 'flight-body'\)/);assert.doesNotMatch(flight,/img\('new-boosters\/propeller-rotor/);
});
