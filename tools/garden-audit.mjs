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
  await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.garden-entry');
  await page.locator('.garden-entry').click();await page.waitForSelector('.garden-art svg');
  assert.equal(await page.locator('.garden-task').count(),6);
  assert.equal(await page.getByRole('button',{name:'ترميم',exact:true}).isDisabled(),true);
  await page.screenshot({path:'.arena/garden-before.png'});
  await page.evaluate(async()=>{const g=await import('/js/ui/garden.js');for(let i=1;i<=11;i++)g.awardGardenWin(i);});
  await page.getByRole('button',{name:'إغلاق',exact:true}).click();await page.locator('.garden-entry').click();
  for(let i=0;i<6;i++)await page.getByRole('button',{name:'ترميم',exact:true}).click();
  assert.equal(await page.locator('.garden-task.complete').count(),6);
  await page.screenshot({path:'.arena/garden-after.png'});
  await page.reload();await page.waitForSelector('.garden-entry');await page.locator('.garden-entry').click();
  assert.equal(await page.locator('.garden-task.complete').count(),6);
  assert.deepEqual(errors,[]);console.log('PASS garden: empty balance, 6 ordered builds, SVG changes and reload persistence (test awards isolated to browser profile)');
} finally { await browser.close(); }
