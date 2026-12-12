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
 assert.equal(await page.locator('#coins').innerText(),'500');assert.equal(await page.locator('#lives').innerText(),'5 MAX');
 const profile=await page.locator('.home-profile').boundingBox();assert.ok(profile.x<30&&profile.y<35);
 await page.locator('.tasks-entry').click();assert.equal(await page.locator('.daily-journey .journal-achievement').count(),3);await page.locator('.overlay .close').click();
 await page.locator('.companions-entry').click();assert.equal(await page.locator('.expedition-card').count(),3);await page.locator('.overlay .close').click();
 await page.locator('.relics-entry').click();assert.equal(await page.locator('.expedition-card').count(),3);await page.locator('.overlay .close').click();
 await page.locator('.atlas-entry').click();await page.locator('.kingdom-card button').first().click();await page.locator('.atlas-level').first().click();await page.waitForSelector('.board .piece');await page.waitForTimeout(500);
 const state=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');return {move:current.game.possibleMoves()[0],before:current.game.moves};});
 const swipe=async(a,b)=>{const r=await page.locator('.board').boundingBox(),pt=i=>({x:r.x+(i%8+.5)*r.width/8,y:r.y+(Math.floor(i/8)+.5)*r.height/8});const A=pt(a),B=pt(b);await page.mouse.move(A.x,A.y);await page.mouse.down();await page.mouse.move(B.x,B.y,{steps:2});await page.mouse.up();};
 await swipe(...state.move);
 // Send the next gesture while the first production cascade is still rendering.
 await swipe(56,57);assert.equal(await page.locator('.board.input-queued').count(),1);
 await page.waitForFunction(()=>!document.querySelector('.board.input-queued'),{timeout:15000});
 const after=await page.evaluate(async()=>(await import('/js/ui/game-view.js')).current.game.moves);assert.ok(after===state.before-1||after===state.before-2);
 await page.screenshot({path:'.arena/queued-production-board.png'});assert.deepEqual(errors,[]);
 console.log('PASS top-left profile, local 500/5 defaults, separate task/companion/relic screens, actual mid-animation gesture buffered and cleared safely');
}finally{await browser.close();}
