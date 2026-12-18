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
  assert.equal(await page.locator('canvas').count(),0);
  assert.equal(await page.locator('.living-king').evaluate(n=>getComputedStyle(n).animationName),'none');
  await page.locator('#gems').click();
  assert.equal(await page.locator('.royal-product').count(),6);
  await page.locator('.royal-product button').first().click();
  await page.locator('input[type=tel]').fill('+967771234567');
  await page.locator('input[type=checkbox]').check();
  await page.getByRole('button',{name:'حفظ مسودة — لم تُرسل',exact:true}).click();
  assert.equal(await page.evaluate(async()=>(await import('/js/ui/store.js')).db.topupDrafts.length),1);
  await page.evaluate(async()=>(await import('/js/ui/screens.js')).go('shop'));
  await page.screenshot({path:'.arena/royal-shop.png',fullPage:true});
  await page.evaluate(async()=>(await import('/js/ui/screens.js')).go('home'));
  await page.getByRole('button',{name:'العجلة الملكية',exact:true}).click();
  await page.screenshot({path:'.arena/royal-wheel.png'});
  const before=await page.evaluate(async()=>structuredClone((await import('/js/ui/store.js')).me()));
  await page.getByRole('button',{name:'تدويرة مجانية',exact:true}).click();
  await page.waitForTimeout(4300);
  const after=await page.evaluate(async()=>structuredClone((await import('/js/ui/store.js')).me()));
  assert.ok(after.wheelFreeAt>0);assert.equal(after.lastWheelResults.length,1);
  await page.evaluate(async()=>{const s=await import('/js/ui/store.js');s.me().gems=1000;s.save();});
  await page.getByRole('button',{name:'10 تدويرات · 150 💎',exact:true}).click();
  assert.equal(await page.evaluate(async()=>(await import('/js/ui/store.js')).me().lastWheelResults.length),10);
  await page.getByRole('button',{name:'إغلاق',exact:true}).click();
  await page.waitForTimeout(1200);
  assert.equal(await page.locator('canvas').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS original static king/no WebGL, gem topup draft, shop, free and 10-spin persistence and close cleanup');
} finally { await browser.close(); }
