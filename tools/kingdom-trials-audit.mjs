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
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.home-profile');
 const snapshot=()=>page.evaluate(async()=>({garden:(await import('/js/ui/garden.js')).loadLocalGarden(),wallet:(await import('/js/ui/journal.js')).loadJournal().wallet,lives:(await import('/js/ui/local-lives.js')).localLives().count}));
 const before=await snapshot();await page.locator('.atlas-entry').click();assert.match(await page.locator('.kingdom-atlas').innerText(),/مملكة الشمس/);await page.locator('[data-open-trials]').click();assert.equal(await page.locator('[data-play-trial]').count(),3);
 for(const id of ['sun-harvest','key-rescue','garden-repair']){
  await page.locator(`[data-play-trial="${id}"]`).click();await page.waitForSelector('.screen.game .piece');
  assert.equal(await page.locator('.boosters button').count(),0);
  await page.evaluate(async()=>{window.__trialView=(await import('/js/ui/game-view.js')).current;window.__best=(await import('/js/core/ally.js')).bestMove;});
  for(let turn=0;turn<22;turn++){
   await page.waitForFunction(()=>!window.__trialView.inputState().presenting&&!window.__trialView.game.hasPending()&&window.__trialView.inputState().locks.every(v=>v===0),null,{timeout:30000});
   if(await page.evaluate(()=>window.__trialView.game.status!=='playing'))break;
   assert.equal(await page.evaluate(()=>window.__trialView.trySwap(...window.__best(window.__trialView.game))),true);
  }
  await page.waitForSelector('.victory-overlay');assert.deepEqual(await snapshot(),before);assert.match(await page.locator('.victory-overlay').innerText(),/دون مكافأة عملة/);
  await page.getByRole('button',{name:'عودة إلى التحديات',exact:true}).click();assert.equal(await page.locator('.trial-record').count(),['sun-harvest','key-rescue','garden-repair'].indexOf(id)+1);
 }
 await page.reload();await page.waitForSelector('.home-profile');await page.locator('.atlas-entry').click();await page.locator('[data-open-trials]').click();assert.equal(await page.locator('.trial-record').count(),3);assert.deepEqual(await snapshot(),before);
 await page.screenshot({path:'.arena/kingdom-trials-completed.png'});
 await page.locator('[data-play-trial="key-rescue"]').click();await page.waitForSelector('.board .piece');await page.evaluate(async()=>(await import('/js/ui/game-view.js')).current.lose());await page.getByRole('button',{name:'عودة إلى التحديات',exact:true}).click();assert.deepEqual(await snapshot(),before);
 await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();(await import('/js/ui/store.js')).db.settings.lang='en';document.documentElement.dir='ltr';(await import('/js/ui/screens.js')).go('home');});await page.setViewportSize({width:320,height:568});await page.locator('.atlas-entry').click();await page.locator('[data-open-trials]').click();await page.locator('[data-play-trial="garden-repair"]').click();await page.waitForSelector('.screen.game');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.match(await page.locator('.level-tag').innerText(),/Path restoration/);
 assert.deepEqual(errors,[]);console.log('PASS three trial wins through actual production inputs/engine, separate persisted completion, sunny atlas label, no paid tools/campaign stars/coins/hearts spent even after trial loss');
}finally{await browser.close();}
