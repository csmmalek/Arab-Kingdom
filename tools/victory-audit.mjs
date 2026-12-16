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
 const show=async stars=>page.evaluate(async stars=>{const {modal,btn}=await import('/js/ui/dom.js');const {victoryArt,celebrateVictory}=await import('/js/ui/victory.js');const m=modal('Victory',[victoryArt(stars),btn('رجوع',()=>m.close())]);celebrateVictory(m.root);},stars);
 await show(3);await page.waitForSelector('.victory-overlay');
 assert.equal(await page.locator('.victory-star.earned').count(),3);assert.equal(await page.locator('.victory-confetti i').count(),36);
 assert.ok(await page.evaluate(()=>document.getAnimations().length>10));
 const duration=await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');return (await sound.load('win')).duration;});assert.ok(duration>1);console.log('Downloaded victory fanfare duration:',duration);
 await page.waitForTimeout(1450);await page.screenshot({path:'.arena/victory-celebration.png'});
 const bounds=await page.evaluate(()=>{const title=document.querySelector('.victory-overlay .dialog-title').getBoundingClientRect(),dialog=document.querySelector('.victory-overlay .dialog').getBoundingClientRect();return title.top>=dialog.top;});assert.ok(bounds);
 await page.getByRole('button',{name:'رجوع',exact:true}).click();await page.waitForTimeout(100);assert.equal(await page.locator('.victory-overlay').count(),0);
 await page.emulateMedia({reducedMotion:'reduce'});await show(1);await page.waitForSelector('.victory-overlay');assert.equal(await page.locator('.victory-star.earned').count(),1);assert.equal(await page.locator('.victory-confetti i').count(),0);await page.getByRole('button',{name:'رجوع',exact:true}).click();
 // Actual production end-of-level path, not only the standalone preview.
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.play-row .play');await page.locator('.play-row .play').click();if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .piece');await page.waitForTimeout(800);
 await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');current.win();});await page.waitForSelector('.victory-overlay');assert.ok(await page.locator('.victory-star.earned').count()>0);assert.equal(await page.locator('.victory-overlay button').count(),3);
 assert.deepEqual(errors,[]);console.log('PASS victory: staggered stars, bounded confetti, external fanfare decode, reduced motion, replay/close, actual production win route');
}finally{await browser.close();}
