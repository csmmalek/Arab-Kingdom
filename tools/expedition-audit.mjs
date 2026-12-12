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
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.atlas-entry');
 // Isolated browser fixture of prior local wins/restoration, not cloud progress or earned money.
 await page.evaluate(async()=>{
  const {journeyOwner,saveJournalSelection}=await import('/js/ui/journal.js'),{recordJourney,freshJournal}=await import('/js/core/journal.js');
  const {freshGarden,gardenWin,buildGarden,GARDEN_TASKS}=await import('/js/core/garden.js');const owner=journeyOwner();
  let j=freshJournal(),g=freshGarden();for(let i=1;i<=11;i++){j=recordJourney(j,{id:`fixture-${i}`,level:i,won:true,stars:3,movesLeft:3});g=gardenWin(g,i);}
  for(const task of GARDEN_TASKS)g=buildGarden(g,task.id).state;
  saveJournalSelection(owner,j);localStorage.setItem(`arab-kingdom-garden-v1:${owner}`,JSON.stringify(g));
 });
 await page.locator('.companions-entry').click();
 assert.equal(await page.locator('.expedition-card').count(),3);
 await page.locator('.expedition-card').nth(1).getByRole('button').click();assert.equal(await page.locator('.expedition-card.equipped').count(),1);
 await page.locator('.overlay .close').click();await page.locator('.relics-entry').click();assert.equal(await page.locator('.expedition-card').count(),3);await page.locator('.expedition-card').nth(2).getByRole('button').click();
 assert.equal(await page.locator('.expedition-card.equipped').count(),1);
 await page.screenshot({path:'.arena/expedition-loadout.png'});
 await page.locator('.overlay .close').click();
 const enter=async()=>{await page.locator('.atlas-entry').click();await page.locator('.kingdom-card button').first().click();await page.locator('.atlas-level').first().click();await page.waitForSelector('.companion-skill');};
 await enter();assert.equal(await page.locator('.relic-equipped').count(),1);
 const before=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');return {rng:current.game.rng.state(),moves:current.game.moves,cells:JSON.stringify(current.game.cells)};});
 await page.locator('.companion-skill').click();assert.equal(await page.locator('.companion-skill').isDisabled(),true);assert.ok(await page.locator('.hinting').count()>=1);
 const after=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');return {rng:current.game.rng.state(),moves:current.game.moves,cells:JSON.stringify(current.game.cells)};});assert.deepEqual(after,before);
 await page.reload();await page.waitForSelector('.atlas-entry');await enter();assert.equal(await page.locator('.companion-skill').isDisabled(),true);
 for(const [width,height] of [[320,568],[390,480],[480,800]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(250);const bounds=await page.evaluate(()=>[...document.querySelectorAll('.game-foot button')].every(node=>{const r=node.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;}));if(!bounds)console.log(await page.locator('.game-foot button').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,r:n.getBoundingClientRect().toJSON()}))));assert.equal(bounds,true,`${width}x${height} footer controls`);
 }
 await page.screenshot({path:'.arena/companion-production-board.png'});assert.deepEqual(errors,[]);
 console.log('PASS 6 collectible cards, equip persistence, real board relic, one-use advice without RNG/board changes, consumed advice survives reload, three mobile bounds; fixtures local only');
}finally{await browser.close();}
