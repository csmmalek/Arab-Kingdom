// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
try {
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.home-profile');
 assert.equal(await page.locator('#coins').innerText(),'500');assert.match(await page.locator('#lives').innerText(),/^5 MAX$/);
 const profile=await page.locator('.home-profile').boundingBox();assert.ok(profile.x<30&&profile.y<35);
 await page.locator('.tasks-entry').click();assert.equal(await page.locator('.daily-journey .journal-achievement').count(),3);await page.locator('.overlay .close').click();
 await page.locator('.companions-entry').click();assert.equal(await page.locator('.expedition-card').count(),3);await page.locator('.overlay .close').click();
 await page.locator('.relics-entry').click();assert.equal(await page.locator('.expedition-card').count(),3);await page.locator('.overlay .close').click();
 await page.locator('.atlas-entry').click();await page.locator('.kingdom-card button').first().click();await page.locator('.atlas-level').first().click();if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .piece');await page.waitForTimeout(500);
 await page.evaluate(async()=>{
  const {current}=await import('/js/ui/game-view.js'),g=current.game,colors=['lion','hexagon','diamond','pearl','crown'];g.level.colors=colors;g.goals=[{type:'lion',count:999,left:999}];g.moves=20;window.__g=g;
  for(const c of g.cells){c.void=false;c.block=c.over=null;c.piece={id:g.nextId++,color:colors[(c.i%8+2*Math.floor(c.i/8))%5],special:null};}
  const set=(r,c,color)=>g.cells[r*8+c].piece.color=color;set(5,0,'lion');set(5,1,'lion');set(4,2,'lion');set(6,5,'pearl');set(6,6,'pearl');set(5,7,'pearl');g.frames=[];
 });
 const swipe=async(a,b)=>{const r=await page.locator('.board').boundingBox(),pt=i=>({x:r.x+(i%8+.5)*r.width/8,y:r.y+(Math.floor(i/8)+.5)*r.height/8});const A=pt(a),B=pt(b);await page.mouse.move(A.x,A.y);await page.mouse.down();await page.mouse.move(B.x,B.y,{steps:2});await page.mouse.up();};
 await swipe(34,42);
 await page.waitForFunction(()=>window.__g._pending?.phase==='cascade'&&document.querySelector('.board').getAnimations({subtree:true}).some(a=>a.playState==='running'));
 const before=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');return {moves:current.game.moves,id:current.game.cells[47].piece.id,pending:current.game.hasPending(),debug:current.inputState()};});assert.equal(before.pending,true);
 await swipe(47,55);
 const after=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');return {moves:current.game.moves,id:current.game.cells[55].piece?.id,falling:document.querySelector('.board').getAnimations({subtree:true}).some(a=>a.playState==='running')};});
 assert.equal(after.moves,before.moves-1);assert.equal(after.id,before.id);assert.equal(after.falling,true);assert.equal(await page.locator('.board.input-queued').count(),0);
 await page.waitForFunction(()=>!window.__g.hasPending(),{timeout:20000});
 const valid=await page.evaluate(async()=>{const g=(await import('/js/ui/game-view.js')).current.game;const ids=g.cells.map(c=>c.piece?.id);return ids.every(Boolean)&&new Set(ids).size===64;});assert.equal(valid,true);
 const rendering=await page.evaluate(()=>({videos:document.querySelectorAll('.game video').length,transition:getComputedStyle(document.querySelector('.piece')).transitionDuration,filter:getComputedStyle(document.querySelector('.piece .gem')).filter}));
 assert.equal(rendering.videos,0);assert.equal(rendering.transition,'0s');assert.equal(rendering.filter,'none');
 await page.screenshot({path:'.arena/immediate-production-board.png'});assert.deepEqual(errors,[]);
 console.log('PASS profile/tasks/collections, real pointer swap changes engine immediately during another active fall, no queued gesture, settled unique cells and no browser errors');
}finally{await browser.close();}
