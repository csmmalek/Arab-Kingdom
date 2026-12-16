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
 assert.equal(await page.locator('#coins').innerText(),'500');assert.match(await page.locator('#lives').innerText(),/^5 MAX$/);
 const profile=await page.locator('.home-profile').boundingBox();assert.ok(profile.x<30&&profile.y<35);
 await page.locator('.tasks-entry').click();assert.equal(await page.locator('.daily-journey .journal-achievement').count(),3);await page.locator('.overlay .close').click();
 await page.locator('.companions-entry').click();assert.equal(await page.locator('.expedition-card').count(),3);await page.locator('.overlay .close').click();
 await page.locator('.relics-entry').click();assert.equal(await page.locator('.expedition-card').count(),3);await page.locator('.overlay .close').click();
 await page.locator('.atlas-entry').click();await page.locator('.kingdom-card button').first().click();await page.locator('.atlas-level').first().click();if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .piece');await page.waitForTimeout(500);
 const result=await page.evaluate(async()=>{
 const {current}=await import('/js/ui/game-view.js'),g=current.game,colors=['lion','hexagon','diamond','pearl','crown'];g.level.colors=colors;g.goals=[{type:'lion',count:999,left:999}];g.moves=20;
 for(const c of g.cells){c.void=false;c.block=c.over=null;c.piece={id:g.nextId++,color:colors[(c.i%8+2*Math.floor(c.i/8))%5],special:null};}
 g.cells[26].piece.special='light';g.cells[27].piece.special='propeller';g.frames=[];
 return await new Promise((resolve,reject)=>{
 let targets=[],arrivals=new Map();const original=g.snap.bind(g);g.snap=(fx,kind,meta)=>{const value=original(fx,kind,meta);if(kind==='transform')targets=fx.find(f=>f.type==='zap').to.map(i=>({i,id:g.cells[i].piece.id}));return value;};
 const observer=new MutationObserver(()=>{for(const target of targets){const node=document.querySelector(`[data-piece-id="${target.id}"] img.propeller`);if(node&&!arrivals.has(target.i))arrivals.set(target.i,performance.now());}if(targets.length&&arrivals.size===targets.length){observer.disconnect();clearTimeout(timeout);g.snap=original;resolve({count:arrivals.size,spread:Math.max(...arrivals.values())-Math.min(...arrivals.values()),expectedSpread:(targets.length-1)*100});}});
 observer.observe(document.querySelector('.board'),{childList:true,subtree:true});const timeout=setTimeout(()=>{observer.disconnect();g.snap=original;reject(Error(`Transforms observed ${arrivals.size}/${targets.length}`));},10000);
 if(!current.trySwap(26,27)){clearTimeout(timeout);observer.disconnect();reject(Error('Swap rejected'));}
 });});
 assert.ok(result.count>3);assert.ok(result.spread>=result.expectedSpread*.7,JSON.stringify(result));assert.deepEqual(errors,[]);console.log('PASS real light+propeller combo transforms individual sprites as pulses arrive',result);
}finally{await browser.close();}
