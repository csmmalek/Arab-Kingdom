// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
try{
 const page=await browser.newPage({viewport:{width:320,height:568}});
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.home-profile');
 for(const [module,method] of [['local-shop','openLocalShop'],['expedition','openExpedition'],['developer-tools','openDeveloperTools']]){
  await page.evaluate(async({module,method})=>{(await import('/js/ui/dom.js')).closeAll();const m=await import(`/js/ui/${module}.js`);if(typeof m[method]!=='function')throw new Error('Missing '+method);m[method]();},{module,method});
  const data=await page.locator('.dialog-body').last().evaluate(n=>{n.scrollTop=10000;const r=n.getBoundingClientRect();return {scroll:n.scrollTop,overflow:n.scrollHeight>n.clientHeight,inside:r.bottom<=innerHeight&&r.top>=0,text:n.textContent,horizontal:n.scrollWidth<=n.clientWidth};});
  assert.ok(data.inside,`${module} outside viewport`);assert.ok(data.horizontal,`${module} horizontal overflow`);if(data.overflow)assert.ok(data.scroll>0,`${module} cannot scroll`);assert.ok(!data.text.includes('null'),`${module} literal null`);
 }
 console.log('PASS small mobile dialogs fit, scroll, have no horizontal overflow or literal null');
}finally{await browser.close();}
