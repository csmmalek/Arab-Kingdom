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
 await page.evaluate(async()=>{
  const {me}=await import('/js/ui/store.js');const {freshGarden,gardenWin,buildGarden,GARDEN_TASKS}=await import('/js/core/garden.js');let s=freshGarden();for(let n=1;n<=60;n++)s=gardenWin(s,n);for(const t of GARDEN_TASKS)s=buildGarden(s,t.id).state;
  window.__gardenKey=`arab-kingdom-garden-v1:${me().uid||me().id}`;localStorage.setItem(window.__gardenKey,JSON.stringify(s));
  (await import('/js/ui/garden.js')).openGarden();
 });
 assert.equal(await page.locator('[data-region-tab]').count(),3);
 await page.locator('[data-region-tab="harbor"]').click();assert.equal(await page.locator('.garden-tasks button').count(),0);
 for(const id of ['oasis','harbor']){
  await page.locator(`[data-region-tab="${id}"]`).click();
  for(let n=1;n<=6;n++){await page.locator('.garden-task.current button').click();await page.waitForSelector(`.built-region-scene[data-render="ready"][data-build-layers="${n}"]`);}
  await page.screenshot({path:`.arena/restoration-${id}.png`});
 }
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem(window.__gardenKey)));assert.equal(saved.completed.length,18);assert.equal(saved.stars,16);
 await page.reload();await page.waitForSelector('.home-profile');await page.locator('.home-region-progress').click();assert.equal(await page.locator('.built-region-scene[data-region="harbor"][data-stage="6"]').count(),1);
 assert.deepEqual(errors,[]);console.log('PASS three regions: locked area cannot build, twelve visible construction layers, shared earned stars, eighteen saved tasks survive reload without cloud grants');
}finally{await browser.close();}
