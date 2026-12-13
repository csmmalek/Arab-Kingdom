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
 await page.goto('http://localhost:8091/');await page.locator('#hammer').click();assert.match(await page.locator('#ice').innerText(),/1/);
 await page.locator('#hammer').click();assert.match(await page.locator('#hammer-status').innerText(),/ظهر الخطأ/);assert.match(await page.locator('#log').innerText(),/hit=2; accepted=true; remainingHP=1/);
 await page.locator('#reset').click();assert.equal(await page.locator('#hammer').isEnabled(),true);
 await page.locator('#timeline').click();await page.waitForTimeout(1300);assert.match(await page.locator('#timeline-status').innerText(),/١٤٥ms/);await page.waitForTimeout(1100);assert.match(await page.locator('#timeline-status').innerText(),/اكتمل السقوط/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);console.log('PASS real frozen-engine hammer reproduction; labeled illustrative timeline; reset/mobile/no browser errors');
}finally{await browser.close();}
