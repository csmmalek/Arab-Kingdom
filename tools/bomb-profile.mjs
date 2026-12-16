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
 const slowdown=Math.max(1,Math.min(6,Number(process.argv[3])||1));const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:slowdown});
 for(const id of ['tnt','tnt+tnt','tnt+light','light+light']){
  await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.home-profile');await page.waitForTimeout(800);
  await page.evaluate(async id=>{
   const {createPreviewScene}=await import('/js/core/preview-scenes.js');const {startLevel,current}=await import('/js/ui/game-view.js');
   const {game,move}=createPreviewScene(id);window.__samples=[];
   document.querySelector('#app').replaceChildren(startLevel(1,{test:true,free:true,sandboxGame:game,onExit(){},onMeasure:(label,ms)=>window.__samples.push({label,ms})}));window.__move=move;window.__view=(await import('/js/ui/game-view.js')).current;
  },id);
  await page.waitForTimeout(700);
  await page.evaluate(()=>{window.__cost={animations:0,enumerations:0,longTasks:[],gaps:[]};window.__go=true;const animate=Element.prototype.animate,get=Element.prototype.getAnimations;Element.prototype.animate=function(...a){window.__cost.animations++;return animate.apply(this,a);};Element.prototype.getAnimations=function(...a){window.__cost.enumerations++;return get.apply(this,a);};new PerformanceObserver(list=>window.__cost.longTasks.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:false});let last=performance.now();function frame(now){window.__cost.gaps.push(now-last);last=now;if(window.__go)requestAnimationFrame(frame);}requestAnimationFrame(frame);});
  const started=Date.now();const attempt=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');return {accepted:current.trySwap(...window.__move),state:current.inputState(),move:window.__move};});
  assert.equal(attempt.accepted,true,JSON.stringify({id,attempt}));
  await page.waitForFunction(()=>!window.__view.game.hasPending()&&!window.__view.inputState().presenting,null,{timeout:60000});
  const report=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js'),g=current.game,ids=g.cells.filter(c=>!c.void).map(c=>c.piece?.id);window.__go=false;return {cost:window.__cost,moves:g.moves,unique:ids.every(Boolean)&&new Set(ids).size===ids.length,samples:window.__samples};});
  assert.equal(report.moves,39,id);assert.equal(report.unique,true,JSON.stringify({id,report}));reports.push({id,cpuSlowdown:slowdown,elapsed:Date.now()-started,...report});
 }
 assert.deepEqual(errors,[]);const {writeFileSync}=await import('node:fs');writeFileSync(`.arena/bomb-profile-${process.argv[2]||'current'}.json`,JSON.stringify(reports,null,2));
 console.log('PASS bomb profile: single TNT, double TNT, light+TNT and full-board clear; production engine/renderer, one move, settled unique cells, no errors. Desktop observations, not phone FPS.');
}finally{await browser.close();}
