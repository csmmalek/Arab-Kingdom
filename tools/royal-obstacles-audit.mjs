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
 const report=await page.evaluate(async()=>{
  const {ROYAL_OBSTACLES}=await import('/js/core/royal-obstacles.js');const {A}=await import('/js/ui/dom.js');
  const {obstacleLook}=await import('/js/ui/obstacle-art.js');let count=0;
  for(const [type,d] of Object.entries(ROYAL_OBSTACLES))for(let stage=0;stage<d.stages;stage++){
   const src=A(obstacleLook(type,Math.max(0,d.stages-1-stage),d.stages-1,stage===d.stages-1));
   const im=new Image();im.src=src;await im.decode();if(!im.naturalWidth)throw Error(src);count++;
  }
  return count;
 });assert.equal(report,72);
 await page.evaluate(async()=>{const {startLevel}=await import('/js/ui/game-view.js');const {go}=await import('/js/ui/screens.js');document.querySelector('#stage').replaceChildren(startLevel(148,{onExit:()=>go('home'),test:true}));});
 if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .b-beehive');await page.waitForTimeout(300);
 const result=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');return {ruleset:current.game.level.ruleset,types:[...new Set(current.game.level.blockers.map(b=>b.type))],broken:[...document.querySelectorAll('.blocker img')].filter(i=>!i.complete||!i.naturalWidth).length};});
 assert.equal(result.ruleset,2);assert.equal(result.broken,0);assert.ok(result.types.includes('beehive'));
 await page.screenshot({path:'.arena/royal-obstacles-board.png'});
 await page.evaluate(async()=>{(await import('/js/ui/help.js')).openHelp();});
 await page.locator('.guide-tab').nth(1).click();assert.equal(await page.locator('.obstacle-stages').count(),20);
 await page.screenshot({path:'.arena/royal-obstacles-guide.png'});assert.deepEqual(errors,[]);
 console.log('PASS all 72 supplied reference states decode, royal board renders new blockers, 20 progressive guides, no browser errors');
}finally{await browser.close();}
