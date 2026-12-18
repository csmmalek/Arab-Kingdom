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
 const count=()=>page.evaluate(async()=>(await import('/js/ui/local-lives.js')).localLives().count);
 async function launch(){await page.locator('.atlas-entry').click();await page.locator('.kingdom-card button').first().click();await page.locator('.atlas-level').first().click();if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .piece');}
 assert.equal(await count(),5);await launch();assert.equal(await count(),5);
 await page.evaluate(async()=>{window.__view=(await import('/js/ui/game-view.js')).current;});await page.waitForFunction(()=>!window.__view.game.hasPending()&&!window.__view.inputState().presenting);await page.evaluate(async()=>(await import('/js/ui/game-view.js')).current.win());await page.getByRole('button',{name:'الرئيسية',exact:true}).click();assert.equal(await count(),5);
 await launch();assert.equal(await count(),5);await page.locator('.pausebtn').click();await page.getByRole('button',{name:'خروج مع حفظ التقدم',exact:true}).click();assert.equal(await count(),5);
 await launch();assert.equal(await count(),5);await page.evaluate(async()=>(await import('/js/ui/game-view.js')).current.lose());await page.getByRole('button',{name:'إنهاء',exact:true}).click();assert.equal(await count(),4);
 await launch();assert.equal(await count(),4);await page.evaluate(async()=>(await import('/js/ui/game-view.js')).current.lose());await page.getByRole('button',{name:'تابع',exact:true}).count().then(async n=>{if(n)await page.getByRole('button',{name:'تابع',exact:true}).click();else await page.getByRole('button',{name:'متابعة',exact:true}).click();});assert.equal(await count(),4);
 await page.evaluate(async()=>{window.__view=(await import('/js/ui/game-view.js')).current;});await page.waitForFunction(()=>!window.__view.game.hasPending()&&!window.__view.inputState().presenting);await page.evaluate(async()=>(await import('/js/ui/game-view.js')).current.win());await page.getByRole('button',{name:'الرئيسية',exact:true}).click();assert.equal(await count(),4);
 await page.reload();await page.waitForSelector('.home-profile');assert.equal(await count(),4);assert.deepEqual(errors,[]);
 console.log('PASS starts, victories, pause exits, restored rounds and rescued victories cost zero; confirmed loss costs one and survives reload');
}finally{await browser.close();}
