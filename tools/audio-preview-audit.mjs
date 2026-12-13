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
 await page.goto('http://localhost:8090/');await page.waitForSelector('[data-sound]');assert.equal(await page.locator('[data-sound]').count(),20);
 const decoded=await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');return (await sound.preload()).filter(Boolean).length;});assert.equal(decoded,21);
 await page.locator('#originals').click();assert.match(await page.locator('[data-sound="win"] small').innerText(),/bell_ring/);await page.locator('#candidates').click();assert.match(await page.locator('[data-sound="win"] small').innerText(),/win.ogg/);assert.match(await page.locator('[data-sound="blast"] small').innerText(),/door_bump/);
 await page.locator('[data-sound="blast"]').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('تسمع الآن'));
 assert.ok(await page.evaluate(async()=>(await import('/js/ui/sound.js')).sound.active.size>0));
 await page.locator('#stop').click();assert.equal(await page.evaluate(async()=>(await import('/js/ui/sound.js')).sound.active.size),0);
 await page.locator('#sequence').click();await page.waitForTimeout(250);await page.locator('#stop').click();await page.waitForTimeout(1400);
 assert.equal(await page.evaluate(async()=>(await import('/js/ui/sound.js')).sound.active.size),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
 console.log('PASS external sound preview: 20 buttons, all candidate and retained recordings decode, comparison toggles, playback, stop cancels sequence, mobile layout, no browser errors');
}finally{await browser.close();}
