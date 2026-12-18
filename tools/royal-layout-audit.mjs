// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://localhost:8080/index.html');
  await page.waitForSelector('.living-king');
  for (const [width,height] of [[320,568],[390,844],[390,480],[480,800]]) {
    await page.setViewportSize({width,height});
    for(const lang of ['ar','en']) {
      await page.evaluate(async lang=>{const {db}=await import('/js/ui/store.js');db.settings.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.documentElement.lang=lang;(await import('/js/ui/screens.js')).go('home');},lang);
      await page.evaluate(async()=>{(await import('/js/ui/wheel.js')).openWheel();});
      const result=await page.evaluate(()=>{
        const dialog=document.querySelector('.dialog'),wheel=document.querySelector('.wheel-stage');
        const d=dialog.getBoundingClientRect(),w=wheel.getBoundingClientRect();
        return {horizontal: d.left>=-1&&d.right<=innerWidth+1,wheelFits:w.width<=d.width,heart:!!document.querySelector('img[src$="life-heart.svg"]'),tokens:getComputedStyle(document.documentElement).getPropertyValue('--royal-panel').trim()};
      });
      assert.ok(result.horizontal&&result.wheelFits);assert.ok(result.heart);assert.equal(result.tokens,'#10334b');
      await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();});
    }
  }
  assert.deepEqual(errors,[]);console.log('PASS royal tokens and wheel layout in Arabic/English at 320/390/480 widths and short viewport; no backend requests simulated');
} finally {await browser.close();}
