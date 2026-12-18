// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
try {
 for(const [width,height] of [[320,568],[360,640],[390,844],[430,932]]){
 const page=await browser.newPage({viewport:{width,height}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.home-profile');
 await page.locator('.atlas-entry').click();await page.locator('.kingdom-card button').first().click();await page.locator('.atlas-level').first().click();if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .piece');await page.waitForTimeout(500);
 const bounds=await page.evaluate(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};return {head:rect('.game-head'),board:rect('.board-wrap'),foot:rect('.game-foot'),screen:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth};});
 assert.equal(bounds.overflow,false);assert.ok(bounds.head.bottom<=bounds.board.y,JSON.stringify(bounds));assert.ok(bounds.board.bottom<=bounds.foot.y,JSON.stringify(bounds));assert.ok(bounds.foot.bottom<=height+1,JSON.stringify(bounds));assert.ok(bounds.board.width>=Math.min(width-32,height-260));assert.deepEqual(errors,[]);
 await page.screenshot({path:`.arena/gameplay-polish-${width}.png`});await page.close();console.log(`PASS gameplay bounds ${width}x${height}`);
 }
}finally{await browser.close();}
