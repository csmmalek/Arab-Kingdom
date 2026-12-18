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
  await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.living-king');
  assert.equal(await page.locator('.palace-stage').count(),0);
  for(const name of ['chat','clans','leaders','shop','home']){
   await page.evaluate(async name=>(await import('/js/ui/screens.js')).go(name),name);
   assert.equal(await page.locator('.screen.lobby').count(),1);
  }
  await page.evaluate(async()=>{(await import('/js/ui/clan-settings.js')).openClanSettings();});
  assert.equal(await page.locator('.clan-setting-field').count(),5);
  await page.getByRole('button',{name:'حفظ',exact:true}).click();
  assert.ok((await page.locator('.dialog [role=status]').innerText()).includes('3–32'));
  await page.getByRole('button',{name:'إغلاق',exact:true}).click();
  await page.evaluate(async()=>{
    const {startLevel}=await import('/js/ui/game-view.js');
    document.querySelector('#stage').replaceChildren(startLevel(1,{test:true,onExit:()=>{}}));
  });
  if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .piece');
  await page.waitForTimeout(600);
  assert.ok(await page.locator('.board .piece').count()>20);
  assert.deepEqual(errors,[]);
  console.log('PASS merged Firebase lobby routes and production board rendering, no WebGL home or browser errors (not live backend verification)');
} finally { await browser.close(); }
