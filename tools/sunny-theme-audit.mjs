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
 for(const tab of ['home','shop','chat','leaders','clans']){
  await page.evaluate(async tab=>(await import('/js/ui/screens.js')).go(tab),tab);
  await page.screenshot({path:'.arena/sunny-'+tab+'.png'});
  assert.equal(await page.locator('video[src*="snowstorm"]').count(),0);
  assert.equal(await page.locator('.sunny-scenery>.scene-video').getAttribute('src'),tab==='home'?'assets/scenes/palace-home.webp':'assets/gameplay/garden-castle.webp');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--royal-panel').trim()),'#754217');
 }
 await page.evaluate(async()=>(await import('/js/ui/screens.js')).go('home'));
 await page.locator('.settingsbtn').click();await page.waitForSelector('.dialog');
 assert.equal(await page.locator('.dialog').last().evaluate(n=>getComputedStyle(n,'::after').display),'none');
 await page.screenshot({path:'.arena/sunny-settings.png'});
 assert.deepEqual(errors,[]);console.log('PASS sunny scenery on all five tabs, warm palette, settings without icicles, no browser errors');
}finally{await browser.close();}
