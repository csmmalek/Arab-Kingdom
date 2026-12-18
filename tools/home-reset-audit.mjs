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
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.home-region-progress');
 assert.equal(await page.locator('.home-region-track').getAttribute('aria-valuenow'),'0');
 const coins=await page.locator('#coins').innerText();
 await page.evaluate(async()=>{const {me}=await import('/js/ui/store.js');localStorage.setItem(`arab-kingdom-garden-v1:${me().uid||me().id}`,JSON.stringify({version:1,stars:10,completed:[],wonLevels:[1,2,3,4,5,6,7,8,9,10]}));(await import('/js/ui/screens.js')).go('home');});
 await page.locator('.home-region-progress').click();await page.getByRole('button',{name:'ترميم',exact:true}).first().click();
 await page.locator('.overlay .close').click();assert.equal(await page.locator('.home-region-track').getAttribute('aria-valuenow'),'1');assert.equal(await page.locator('#coins').innerText(),coins);
 await page.reload();await page.waitForSelector('.home-region-progress');assert.equal(await page.locator('.home-region-track').getAttribute('aria-valuenow'),'1');
 const images=await page.locator('.cards-entry img,.season-entry img').evaluateAll(ns=>ns.map(n=>n.src));assert.notEqual(images[0],images[1]);
 await page.screenshot({path:'.arena/palace-home-reset.png'});assert.deepEqual(errors,[]);
 console.log('PASS restoration progress reads real state, refreshes on task close, persists on reload, does not grant currency; distinct collection/season art');
}finally{await browser.close();}
