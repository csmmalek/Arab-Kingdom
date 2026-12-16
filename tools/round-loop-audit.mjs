// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
try {
 const page=await browser.newPage({viewport:{width:360,height:640}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.home-profile');
 const snapshot=()=>page.evaluate(async()=>({lives:(await import('/js/ui/local-lives.js')).localLives().count,garden:(await import('/js/ui/garden.js')).loadLocalGarden()}));
 const before=await snapshot();await page.locator('.play-row .play').click();await page.waitForSelector('.round-brief');
 assert.ok(await page.locator('.round-brief .prep-goal').count()>0);assert.equal((await snapshot()).lives,before.lives);
 await page.screenshot({path:'.arena/round-brief-360.png'});await page.locator('.round-brief .close').click();assert.deepEqual(await snapshot(),before);
 await page.context().setOffline(true);
 await page.evaluate(async()=>{(await import('/js/ui/collection.js')).openCollection();});await page.getByRole('button',{name:'إعادة المحاولة',exact:true}).waitFor();assert.match(await page.locator('.collection-panel').innerText(),/اتصال/);await page.locator('.overlay .close').click();
 await page.evaluate(async()=>{(await import('/js/ui/supabase-shop.js')).openSupabaseShop();});assert.match(await page.locator('.supabase-shop').innerText(),/لا شراء/);await page.locator('.overlay .close').click();
 assert.deepEqual(await snapshot(),before);await page.context().setOffline(false);
 for(let round=0;round<2;round++){
  await page.locator('.atlas-entry').click();await page.locator('.kingdom-card button').first().click();await page.locator('.atlas-level').first().click();if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .piece');
  await page.evaluate(async()=>{(await import('/js/ui/game-view.js')).current.win();});await page.waitForSelector('.victory-overlay');
  const now=await snapshot();assert.equal(now.lives,before.lives);assert.equal(now.garden.stars,before.garden.stars+1);
  assert.match(await page.locator('.victory-overlay').innerText(),round===0?/\+1 نجمة/:/\+0 نجمة/);
  if(round===0){await page.locator('[data-build-after-win]').click();await page.waitForSelector('.garden-dialog');await page.locator('.garden-dialog .close').count();await page.locator('.overlay .close').click();}
  else await page.getByRole('button',{name:'الرئيسية',exact:true}).click();
 }
 assert.deepEqual(errors,[]);console.log('PASS prelevel goals/cancel/no heart cost; offline account panels never show invented balances; first-win star exact, replay zero, victory-to-building loop');
}finally{await browser.close();}
