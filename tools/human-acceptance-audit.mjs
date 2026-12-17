// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
try{
 const page=await browser.newPage({viewport:{width:320,height:568}}),errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()!=='GET')writes.push(r.url());});
 await page.goto('http://localhost:8080/tools/acceptance/');await page.waitForSelector('#scenarios article');assert.equal(await page.locator('#scenarios article').count(),12);assert.ok(await page.locator('audio').count()>30);assert.equal(await page.locator('audio[autoplay]').count(),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.getByRole('button',{name:'تنزيل تقرير JSON',exact:true}).click();assert.match(await page.locator('#status').innerText(),/حدد المراجع/);
 await page.locator('#reviewer').fill('synthetic-browser-review');await page.locator('#revision').fill('fixture-not-live-acceptance');await page.locator('#environment').selectOption('simulated');
 await page.locator('#scenarios select').first().selectOption('pass');await page.getByRole('button',{name:'تنزيل تقرير JSON',exact:true}).click();assert.match(await page.locator('#status').innerText(),/دليل فعلي/);
 await page.locator('#scenarios textarea').first().fill('Synthetic export test only, not human audio approval.');await page.getByRole('button',{name:'حفظ محلي',exact:true}).click();await page.reload();await page.waitForSelector('#scenarios article');assert.equal(await page.locator('#reviewer').inputValue(),'synthetic-browser-review');assert.equal(await page.locator('#scenarios select').first().inputValue(),'pass');
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'تنزيل تقرير JSON',exact:true}).click()]);const {readFileSync}=await import('node:fs');const report=JSON.parse(readFileSync(await download.path(),'utf8'));assert.equal(report.releaseGateModified,false);assert.equal(report.kind,'human-entered-unverified');assert.equal(report.metadata.environment,'simulated');assert.equal(report.results.filter(r=>r.status==='pending').length,11);assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
 await page.goto('http://localhost:8080/art-review/abbasid/');await page.waitForSelector('.scenes img');await page.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth===672&&i.naturalHeight===900));assert.equal(await page.locator('.scenes img').count(),2);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.match(await page.locator('.notice').innerText(),/غير معتمد/);assert.deepEqual(errors,[]);
 console.log('PASS manual acceptance page: 12 scenarios, runtime audio catalog, mobile width, no autoplay, local persistence, export identity/evidence guards, no writes/network mutations; not human acceptance');
}finally{await browser.close();}
