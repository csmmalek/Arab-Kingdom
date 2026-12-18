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
 const initial=await page.locator('#coins').innerText();assert.equal(initial,'500');
 await page.locator('.season-entry').click();await page.getByRole('button',{name:'تسجيل الدخول',exact:true}).waitFor();assert.equal(await page.locator('.cloud-season-tiers').count(),0);await page.locator('.overlay .close').click();
 await page.context().setOffline(true);
 await page.locator('.play-row .round').first().click();await page.getByRole('button',{name:/استلم.*100/}).click();assert.equal(await page.locator('#coins').innerText(),'600');
 await page.locator('.play-row .round').first().click();assert.equal(await page.getByRole('button',{name:/استلم.*100/}).count(),0);await page.locator('.overlay .close').click();
 await page.locator('.play-row .play').click();if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .piece');assert.equal(await page.locator('.cloud-form').count(),0);
 const p=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');return {moves:current.game.moves,hasCloudUid:!!(await import('/js/ui/store.js')).me().uid};});assert.ok(p.moves>0);assert.equal(p.hasCloudUid,false);
 await page.context().setOffline(false);await page.reload();await page.waitForSelector('#coins');assert.equal(await page.locator('#coins').innerText(),'600');assert.deepEqual(errors,[]);
 console.log('PASS no-login primary play while offline, local daily saved once, reload retains coins, account season requires real sign-in; browser warm-cache fixture, not native cold-start/cloud sync');
}finally{await browser.close();}
