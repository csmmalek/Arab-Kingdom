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
 const result=await page.evaluate(async()=>{
 const {boosterFX}=await import('/js/ui/booster-fx.js');const board=document.querySelector('.board'),root=document.querySelector('.game'),layer=document.querySelector('.layer.fx'),fx=boosterFX(layer,board,8);fx.effect({type:'blast',cell:27,radius:2});await new Promise(r=>setTimeout(r,220));const shaking=board.getAnimations().some(a=>a.playState==='running'),screenShaking=root.getAnimations().some(a=>a.playState==='running');fx.dispose();const stopped=board.getAnimations().length===0;return {shaking,screenShaking,stopped};});assert.equal(result.shaking,true);assert.equal(result.screenShaking,false);assert.equal(result.stopped,true);assert.deepEqual(errors,[]);console.log('PASS bomb shakes only board at release, not background/HUD; dispose cancels shake');
}finally{await browser.close();}
