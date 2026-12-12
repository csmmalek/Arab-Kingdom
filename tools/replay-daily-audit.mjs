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
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.living-king');
 // Real deterministic engine fixture: runs legal actions to a terminal result, not a server login/reward test.
 const fixture=await page.evaluate(async()=>{
  const {Game}=await import('/js/core/engine.js'),{generateLevel}=await import('/js/core/levels.js'),{recordReplay}=await import('/js/core/replay.js');
  const {saveReplay,openReplays}=await import('/js/ui/replays.js'),{journeyOwner}=await import('/js/ui/journal.js'),{me}=await import('/js/ui/store.js');
  const before=JSON.stringify(me()),game=new Game(generateLevel(1),123),recorder=recordReplay(game,{level:1,seed:123});
  let limit=100;while(game.status==='playing'&&limit--){game.swap(...game.possibleMoves()[0]);game.frames=[];}
  const raw=recorder.export();if(!raw)throw Error('No fixture replay');if(!saveReplay(journeyOwner(),raw))throw Error('Save failed');openReplays();
  return {before,steps:raw.actions.length};
 });
 await page.locator('.replay-library>.btn.blue').first().click();await page.waitForSelector('.replay-board');
 assert.equal(await page.locator('.replay-cell').count(),64);
 for(let i=0;i<fixture.steps;i++)await page.getByRole('button',{name:'التالي',exact:true}).click();
 assert.match(await page.locator('.replay-library [role=status]').innerText(),/تطابقت/);
 assert.equal(await page.evaluate(async()=>(JSON.stringify((await import('/js/ui/store.js')).me()))),fixture.before);
 for(const [width,height] of [[320,568],[390,480],[480,800]]){
  await page.setViewportSize({width,height});assert.ok(await page.evaluate(()=>{const r=document.querySelector('.replay-board').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}));
 }
 await page.screenshot({path:'.arena/replay-viewer.png'});
 await page.locator('.overlay .close').click();
 await page.evaluate(async()=>{const {openDailyJourney}=await import('/js/ui/daily-journey.js');openDailyJourney();});
 assert.equal(await page.locator('.daily-journey .journal-achievement').count(),3);
 await page.screenshot({path:'.arena/daily-journey.png'});
 assert.deepEqual(errors,[]);console.log('PASS actual-engine terminal replay matches, 64 cells, no player mutation, responsive replay bounds, daily UI; not live cloud verification');
}finally{await browser.close();}
