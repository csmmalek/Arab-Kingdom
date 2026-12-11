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
  await page.goto('http://localhost:8080/fx-preview.html');
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 100));
  await page.getByRole('button',{name:'كرة الضوء',exact:true}).click({force:true});
  await page.clock.runFor(800);
  const targeting = await page.locator('.demo-gem img').evaluateAll(nodes => nodes.every(n => Number(getComputedStyle(n).opacity) > .9));
  assert.ok(targeting, 'no gem disappears while beams are still marking targets');
  await page.screenshot({path:'.arena/light-targeting.png'});
  await page.clock.runFor(2400);
  await page.waitForTimeout(200);
  const removed = await page.locator('.demo-gem img').evaluateAll(nodes => nodes.filter(n => Number(getComputedStyle(n).opacity) < .1).length);
  assert.ok(removed >= 16, 'targets burst after all beams finish');
  await page.screenshot({path:'.arena/light-burst.png'});
  assert.deepEqual(errors,[]);
  console.log('PASS: light-ball retains targets during sequential selection, then bursts all targets');
} finally { await browser.close(); }
