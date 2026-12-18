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
  await page.goto('http://localhost:8080/index.html');
  await page.waitForSelector('.living-king');
  await page.locator('.atlas-entry').click();await page.locator('.kingdom-card button').first().click();
  assert.equal(await page.locator('.guardian-card button').isDisabled(),true);
  await page.evaluate(async()=>{const {awardGardenWin}=await import('/js/ui/garden.js');for(let i=1;i<=10;i++)awardGardenWin(i);(await import('/js/ui/dom.js')).closeAll();});
  await page.locator('.atlas-entry').click();await page.locator('.kingdom-card button').first().click();
  assert.equal(await page.locator('.guardian-card button').isEnabled(),true);
  await page.locator('.guardian-card button').click();await page.waitForSelector('.guardian-hud');await page.waitForTimeout(800);
  assert.equal(await page.locator('.guardian-hud progress').count(),2);
  assert.equal(await page.locator('.boss-game .booster').count(),0);
  await page.screenshot({path:'.arena/guardian-battle.png'});
  for(const [width,height] of [[320,568],[390,480],[390,844]]){
    await page.setViewportSize({width,height});
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
    assert.ok(await page.evaluate(()=>{const b=document.querySelector('.board').getBoundingClientRect(),h=document.querySelector('.guardian-hud').getBoundingClientRect();return b.width>80&&b.left>=0&&b.right<=innerWidth+1&&b.top>=h.bottom-1&&b.bottom<innerHeight;}));
  }
  const move=await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');const [a,b]=current.game.possibleMoves()[0],r=document.querySelector('.board').getBoundingClientRect();const pt=i=>({x:r.left+(i%8+.5)*r.width/8,y:r.top+(Math.floor(i/8)+.5)*r.height/8});return {a:pt(a),b:pt(b),moves:current.game.moves};});
  await page.mouse.move(move.a.x,move.a.y);await page.mouse.down();await page.mouse.move(move.b.x,move.b.y,{steps:8});await page.mouse.up();
  await page.waitForFunction(async before=>(await import('/js/ui/game-view.js')).current.game.moves===before-1,move.moves);await page.waitForTimeout(4000);
  // Existing result hooks test persistence/defeat UX, not a naturally solved encounter.
  await page.evaluate(async()=>{(await import('/js/ui/game-view.js')).current.lose();});
  await page.waitForSelector('.dialog');assert.equal(await page.getByRole('button',{name:'استمرار',exact:true}).count(),0);
  await page.getByRole('button',{name:'إعادة',exact:true}).click();await page.waitForSelector('.guardian-hud');
  await page.evaluate(async()=>{(await import('/js/ui/game-view.js')).current.win();});await page.waitForSelector('.guardian-victory');
  const result=await page.evaluate(async()=>{const {journeyOwner,loadJournal}=await import('/js/ui/journal.js');const {loadBossRecord}=await import('/js/ui/bosses.js');const {loadLocalGarden}=await import('/js/ui/garden.js');return {bosses:loadBossRecord(journeyOwner()).defeated,journal:Object.keys(loadJournal().levels),stars:loadLocalGarden().stars};});
  assert.deepEqual(result.bosses,['guardian-frozen']);assert.equal(result.stars,10);assert.deepEqual(result.journal,[]);
  await page.reload();await page.waitForSelector('.atlas-entry');await page.locator('.atlas-entry').click();await page.locator('.kingdom-card button').first().click();assert.ok((await page.locator('.guardian-card button').textContent()).includes('مُنجز'));
  assert.deepEqual(errors,[]);console.log('PASS guardian unlock, actual board move, mobile HUD bounds, defeat/retry and local badge persistence fixtures; no campaign star or journal farming');
} finally {await browser.close();}
