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
  await page.goto('http://localhost:8080/new-assets-preview.html?study=1');
  await page.waitForSelector('.asset');
  assert.equal(await page.locator('.asset').count(),5);
  await page.clock.install(); await page.clock.pauseAt(new Date(Date.now()+50));
  for (const [name,at,file] of [['برميل القنبلة',850,'barrel'],['المروحة الجليدية',850,'propeller'],['صاروخ أفقي',600,'rocket'],['كرة الجواهر',1050,'light']]) {
    await page.getByRole('button',{name,exact:true}).click({force:true});
    await page.clock.runFor(at);
    await page.screenshot({path:`.arena/new-${file}.png`});
  }
  await page.getByRole('button',{name:'عرض بطيء ×½',exact:true}).click({force:true});
  assert.equal(await page.locator('#slow').getAttribute('aria-pressed'),'true');
  assert.deepEqual(errors,[]);
  console.log('PASS: five user-art demos, slow motion, no browser errors');
} finally { await browser.close(); }
