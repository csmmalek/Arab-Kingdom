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
  await page.locator('.wheel-entry').click();
  assert.equal(await page.locator('.wheel-pins i').count(),24);
  const before=await page.evaluate(async()=>JSON.stringify((await import('/js/ui/store.js')).me()));
  await page.locator('[data-wheel-preview]').click();await page.waitForTimeout(5200);
  assert.ok((await page.locator('.wheel-result').textContent()).includes('دون جائزة'));
  assert.equal(await page.evaluate(async()=>JSON.stringify((await import('/js/ui/store.js')).me())),before);
  await page.screenshot({path:'.arena/physical-wheel.png'});
  await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();});
  assert.deepEqual(errors,[]);console.log('PASS physical wheel preview, 24 rim pins, result label, no local wallet mutation');
}finally{await browser.close();}
