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
  await page.locator('.settingsbtn').click();
  await page.getByRole('button',{name:'نسخة احتياطية يدوية',exact:true}).click();
  const original = await page.evaluate(async () => structuredClone((await import('/js/ui/store.js')).me()));
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button',{name:'تصدير نسخة',exact:true}).click();
  const download = await downloadPromise; await download.saveAs('.arena/backup-audit.json');
  const exported = JSON.parse(await (await import('node:fs/promises')).readFile('.arena/backup-audit.json','utf8'));
  assert.equal(exported.profile.gems,original.gems); assert.equal(exported.profile.email,undefined);
  await page.locator('input[type=file]').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  assert.equal(await page.getByRole('button',{name:'استبدال',exact:true}).count(),0);
  exported.profile.coins=1234; exported.profile.gems=17;
  await page.locator('input[type=file]').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});
  await page.getByRole('button',{name:'استبدال',exact:true}).click();
  const restored = await page.evaluate(async () => (await import('/js/ui/store.js')).me());
  assert.equal(restored.coins,1234); assert.equal(restored.gems,17); assert.equal(restored.id,original.id);
  assert.deepEqual(errors,[]);
  console.log('PASS: manual export, invalid import rejection, confirmed restore, gem/identity preservation');
} finally { await browser.close(); }
