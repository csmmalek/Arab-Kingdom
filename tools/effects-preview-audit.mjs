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
 await page.goto('http://localhost:8080/?preview=effects');await page.waitForSelector('.effects-controls');
 const calls=[];await page.exposeFunction('captureSound',(name,opts)=>calls.push({name,opts}));
 await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');const original=sound.play.bind(sound);sound.play=(name,opts)=>{window.captureSound(name,opts);original(name,opts);};});
 const controls=page.locator('.effects-controls button');
 for(const index of [0,1,2,3,4,5]){await controls.nth(index).click();await page.waitForTimeout(index===4?1900:1500);}
 assert.ok(calls.some(c=>c.name==='match'));assert.ok(calls.some(c=>c.name==='land'));assert.ok(calls.some(c=>c.name==='blast'));assert.ok(calls.some(c=>c.name==='rocket'));assert.ok(calls.some(c=>c.name==='lightBurst'));
 await controls.nth(6).click();await page.waitForSelector('.victory-art');await page.waitForTimeout(800);await page.locator('.victory-overlay .close').click();await page.waitForTimeout(500);
 await controls.nth(0).click();await page.waitForTimeout(100);await page.screenshot({path:'.arena/effects-preview.png'});
 const bounds=await page.locator('.effects-stage').boundingBox();assert.ok(bounds.width<=390);assert.equal(await page.locator('.effects-stage canvas').count(),1);assert.deepEqual(errors,[]);
 await page.locator('.overlay .close').click();assert.equal(await page.locator('.effects-stage').count(),0);
 console.log('PASS interactive preview: match, landing, rocket, blast, lightning, ice, victory; sound dispatch; single canvas; cleanup; no browser errors');
}finally{await browser.close();}
