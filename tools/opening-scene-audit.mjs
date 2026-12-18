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
 await page.evaluate(async()=>{(await import('/src/chest/OpeningReview.js')).openOpeningReview();});
 await page.waitForFunction(()=>document.querySelector('.opening-review')?.dataset.sceneReady==='true'||document.querySelector('.opening-review [role=status]')?.textContent.includes('failed'),{timeout:30000});
 console.log(await page.locator('.opening-review [role=status]').innerText());
 assert.equal(await page.locator('.opening-review canvas').count(),1);await page.screenshot({path:'.arena/opening-idle.png'});
 await page.getByRole('button',{name:'افتح',exact:true}).click();await page.waitForTimeout(5700);await page.screenshot({path:'.arena/opening-reveal.png'});
 console.log(await page.locator('.opening-review .note').allTextContents());assert.deepEqual(errors,[]);
 await page.locator('.opening-review-overlay .close').click();assert.equal(await page.locator('.opening-review canvas').count(),0);
 console.log('PASS real GLB WebGL opening and teardown without page errors');
}finally{await browser.close();}
