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
  await page.evaluate(async () => { (await import('/js/config/game.js')).CONFIG.flags.socialPreview = true; });
  assert.equal(await page.locator('.navbar .nav').nth(2).getAttribute('data-tab'), 'home');
  const resources = await page.locator('.topbar .res').evaluateAll(nodes => nodes.map(n => {const r=n.getBoundingClientRect();return [r.y,r.height];}));
  assert.deepEqual(resources[0], resources[1]); assert.deepEqual(resources[1], resources[2]);
  await page.screenshot({path:'.arena/home-resources.png'});
  await page.locator('[data-tab="chat"]').click();
  assert.equal(await page.locator('.chat-panel .tabs button').count(),2);
  await page.locator('.chat-compose input').fill('رسالة أصدقاء محلية'); await page.locator('.chat-compose button').click();
  await page.getByRole('button',{name:'العالم',exact:true}).click();
  assert.equal(await page.locator('.chat-bubble').count(),0);
  await page.waitForTimeout(2100);
  await page.locator('.chat-compose input').fill('رسالة عالم محلية'); await page.locator('.chat-compose button').click();
  await page.screenshot({path:'.arena/chat.png'});
  await page.locator('[data-tab="clans"]').click();
  await page.getByRole('button',{name:'دردشة التحالف',exact:true}).click();
  assert.equal(await page.locator('.chat-bubble').count(),0);
  await page.waitForTimeout(2100);
  await page.locator('.chat-compose input').fill('رسالة تحالف محلية'); await page.locator('.chat-compose button').click();
  await page.screenshot({path:'.arena/clan-chat.png'});
  await page.locator('[data-tab="chat"]').click();
  assert.equal(await page.locator('.chat-bubble').count(),1);
  assert.ok((await page.locator('.chat-bubble').textContent()).includes('رسالة عالم'));
  assert.deepEqual(errors,[]);
  console.log('PASS: centered home, aligned resources, isolated friends/world/clan rooms, no browser errors');
} finally { await browser.close(); }
