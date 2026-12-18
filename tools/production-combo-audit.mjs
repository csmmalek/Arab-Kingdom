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
 const reports=[];
 for(const id of ['rocketH','rocketV','tnt','propeller','light','rocketH+rocketH','rocketH+tnt','rocketH+propeller','rocketH+light','tnt+tnt','tnt+propeller','tnt+light','propeller+propeller','propeller+light','light+light']){
  await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.home-profile');await page.waitForTimeout(800);
  await page.evaluate(async id=>{
   const {createPreviewScene}=await import('/js/core/preview-scenes.js');const {startLevel,current}=await import('/js/ui/game-view.js');
   const {game,move}=createPreviewScene(id);window.__samples=[];
   document.querySelector('#app').replaceChildren(startLevel(1,{test:true,free:true,sandboxGame:game,onExit(){},onMeasure:(label,ms)=>window.__samples.push({label,ms})}));window.__move=move;window.__view=(await import('/js/ui/game-view.js')).current;
  },id);
  await page.waitForTimeout(700);
  const started=Date.now();const attempt=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');return {accepted:current.trySwap(...window.__move),state:current.inputState(),move:window.__move};});
  assert.equal(attempt.accepted,true,JSON.stringify({id,attempt}));
  await page.waitForFunction(()=>!window.__view.game.hasPending()&&!window.__view.inputState().presenting,null,{timeout:60000});
  const report=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js'),g=current.game,ids=g.cells.filter(c=>!c.void).map(c=>c.piece?.id);return {moves:g.moves,unique:ids.every(Boolean)&&new Set(ids).size===ids.length,samples:window.__samples};});
  assert.equal(report.moves,39,id);assert.equal(report.unique,true,JSON.stringify({id,report}));reports.push({id,elapsed:Date.now()-started,...report});
 }
 assert.deepEqual(errors,[]);const {writeFileSync}=await import('node:fs');writeFileSync('.arena/production-combo-results.json',JSON.stringify(reports,null,2));
 console.log('PASS 5 helpers + 10 combos through production GameView; one move each, settled unique cells, no page errors. Timings are desktop headless observations, not device FPS.');
}finally{await browser.close();}
