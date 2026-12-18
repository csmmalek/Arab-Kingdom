// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.atlas-entry');
  const enter=async()=>{await page.locator('.atlas-entry').click();await page.locator('.kingdom-card button').first().click();await page.locator('.atlas-level').first().click();if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .piece');};
  await enter();await page.waitForTimeout(600);
  const expected=await page.evaluate(async()=>{const{current}=await import('/js/ui/game-view.js'),{loadLocalRound}=await import('/js/ui/local-round.js');const owner=(await import('/js/ui/journal.js')).journeyOwner();const move=current.game.possibleMoves()[0];if(!current.trySwap(...move))throw Error('Move rejected');
   // Removing the view flushes its pending checkpoint, as navigation/background does.
   document.getElementById('stage').replaceChildren();await new Promise(r=>setTimeout(r,30));const saved=loadLocalRound(owner,1);if(!saved)throw Error('Missing interrupted checkpoint');const g=saved.game;while(g.hasPending())g.stepCascade();return{moves:g.moves,cells:JSON.stringify(g.cells),rng:g.rng.state(),lives:(await import('/js/ui/local-lives.js')).localLives().count};});
  await page.reload();await page.waitForSelector('.atlas-entry');await enter();await page.evaluate(async()=>{window.__recoveryView=(await import('/js/ui/game-view.js')).current;});await page.waitForFunction(()=>!window.__recoveryView.game.hasPending()&&!window.__recoveryView.inputState().presenting);
  const actual=await page.evaluate(async()=>{const{current}=await import('/js/ui/game-view.js'),g=current.game;return{moves:g.moves,cells:JSON.stringify(g.cells),rng:g.rng.state(),lives:(await import('/js/ui/local-lives.js')).localLives().count};});
  assert.deepEqual(actual,expected);assert.deepEqual(errors,[]);console.log('PASS interrupted production local journey checkpoint resumes deterministically with matching cells, moves, RNG and no extra heart loss; not cloud evidence');
}finally{await browser.close();}
