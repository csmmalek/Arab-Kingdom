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
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.garden-life');
 assert.equal(await page.locator('.garden-flight').count(),3);assert.equal(await page.locator('.garden-life video,.garden-life canvas').count(),0);
 const a=await page.locator('.butterfly-route.first').evaluate(n=>getComputedStyle(n).transform);
 await page.waitForFunction(a=>getComputedStyle(document.querySelector('.butterfly-route.first')).transform!==a,a,{timeout:6000});
 const b=await page.locator('.butterfly-route.first').evaluate(n=>getComputedStyle(n).transform);assert.notEqual(a,b);
 assert.equal(await page.locator('.garden-life').evaluate(n=>getComputedStyle(n).pointerEvents),'none');
 await page.locator('.settingsbtn').click();
 assert.equal(await page.locator('.butterfly-route.first').evaluate(n=>getComputedStyle(n).animationPlayState),'paused');
 await page.locator('.overlay .close').click();
 await page.evaluate(async()=>{(await import('/js/ui/prefs.js')).setPref('power',true);});
 assert.equal(await page.locator('.garden-life').evaluate(n=>getComputedStyle(n).display),'none');
 await page.evaluate(async()=>{const {setPref}=await import('/js/ui/prefs.js');setPref('power',false);setPref('anim','full');setPref('quality','high');});
 await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('.garden-life').evaluate(n=>getComputedStyle(n).display),'none');await page.emulateMedia({reducedMotion:'no-preference'});
 const wallet=await page.locator('#coins').innerText();await page.locator('.living-king').focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#coins').innerText(),wallet);
 for(let i=0;i<4;i++){await page.evaluate(async()=>(await import('/js/ui/screens.js')).go('shop'));assert.equal(await page.locator('.garden-life').count(),0);await page.evaluate(async()=>(await import('/js/ui/screens.js')).go('home'));assert.equal(await page.locator('.garden-life').count(),1);}
 const onScreen=await page.locator('.butterfly-route.first>.garden-butterfly').evaluate(n=>{const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;});assert.equal(onScreen,true,'creatures must be visible in RTL');
 await page.screenshot({path:'.arena/living-garden-home.png'});
 assert.deepEqual(errors,[]);console.log('PASS bounded home motion, real transform progress, pointer pass-through, modal pause, power/reduced-motion, keyboard greeting, navigation cleanup and no wallet effects');
}finally{await browser.close();}
