import test from 'node:test';
import assert from 'node:assert/strict';
import { createPreviewScene, PREVIEW_SCENES } from '../js/core/preview-scenes.js';
test('all preview singles and ten combinations execute real game moves',()=>{
 assert.equal(PREVIEW_SCENES.filter(s=>s.group==='combo').length,10);
 for(const scene of PREVIEW_SCENES){const {game,move}=createPreviewScene(scene.id);assert.ok(game.swap(...move),scene.id);assert.ok(game.takeFrames().length>1,scene.id);}
});
test('single TNT and double-light have distinct engine footprints',()=>{
 const one=createPreviewScene('tnt');one.game.swap(...one.move);const single=one.game.takeFrames().find(f=>f.fx.some(x=>x.type==='blast'));
 assert.equal(single.fx.find(f=>f.type==='blast').radius,2);
 const two=createPreviewScene('light+light');two.game.swap(...two.move);assert.ok(two.game.takeFrames().some(f=>f.fx.some(x=>x.type==='blast'&&x.radius===8)));
});
test('creation scenes start without automatic matches and produce the intended helper',()=>{
 for(const scene of PREVIEW_SCENES.filter(s=>s.creates)){
  const {game,move}=createPreviewScene(scene.id);assert.equal(game.findMatches().length,0);game.swap(...move);
  assert.ok(game.takeFrames().some(frame=>frame.cells.some(cell=>cell.piece?.special===scene.creates)),scene.id);
 }
});
