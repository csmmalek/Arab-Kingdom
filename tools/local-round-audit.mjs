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
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.atlas-entry');
 const enter=async()=>{await page.locator('.atlas-entry').click();await page.locator('.kingdom-card button').first().click();await page.locator('.atlas-level').first().click();if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .piece');};
 await enter();await page.waitForTimeout(700);
 const before=await page.evaluate(async()=>{
  const {current}=await import('/js/ui/game-view.js');const [a,b]=current.game.possibleMoves()[0],r=document.querySelector('.board').getBoundingClientRect();
  const pt=i=>({x:r.left+(i%8+.5)*r.width/8,y:r.top+(Math.floor(i/8)+.5)*r.height/8});return {a:pt(a),b:pt(b),moves:current.game.moves};
 });
 await page.mouse.move(before.a.x,before.a.y);await page.mouse.down();await page.mouse.move(before.b.x,before.b.y,{steps:8});await page.mouse.up();
 await page.waitForFunction(async before=>(await import('/js/ui/game-view.js')).current.game.moves===before-1,before.moves);
 await page.waitForTimeout(3500);
 const saved=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');return {moves:current.game.moves,cells:JSON.stringify(current.game.cells),rng:current.game.rng.state()};});
 await page.reload();await page.waitForSelector('.atlas-entry');await enter();
 const resumed=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');return {moves:current.game.moves,cells:JSON.stringify(current.game.cells),rng:current.game.rng.state()};});
 assert.deepEqual(resumed,saved);assert.deepEqual(errors,[]);console.log('PASS production local journey move persists across reload with identical cells, moves and RNG; not cloud upload');
}finally{await browser.close();}
