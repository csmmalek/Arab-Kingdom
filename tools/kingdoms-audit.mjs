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
  await page.locator('.atlas-entry').click();
  assert.equal(await page.locator('.kingdom-card').count(),5);
  assert.equal(await page.locator('.kingdom-card.unexplored').count(),4);
  await page.screenshot({path:'.arena/kingdom-atlas.png'});
  await page.locator('.kingdom-card button').first().click();
  assert.equal(await page.locator('.atlas-level').count(),100);
  assert.equal(await page.locator('.atlas-level:not(:disabled)').count(),1);
  await page.locator('.atlas-level').first().click();
  if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .piece');await page.waitForTimeout(800);
  const move=await page.evaluate(async()=>{
    const {current}=await import('/js/ui/game-view.js');
    const [a,b]=current.game.possibleMoves()[0],r=document.querySelector('.board').getBoundingClientRect();
    const pt=i=>({x:r.left+(i%8+.5)*r.width/8,y:r.top+(Math.floor(i/8)+.5)*r.height/8});
    return {a:pt(a),b:pt(b),moves:current.game.moves};
  });
  await page.mouse.move(move.a.x,move.a.y);await page.mouse.down();await page.mouse.move(move.b.x,move.b.y,{steps:8});await page.mouse.up();
  await page.waitForFunction(async before=>(await import('/js/ui/game-view.js')).current.game.moves===before-1,move.moves);
  await page.waitForTimeout(3500);
  // Existing admin fixture exercises result persistence, not a claimed naturally won board.
  await page.evaluate(async()=>{(await import('/js/ui/game-view.js')).current.win();});
  await page.waitForSelector('.victory-overlay .victory-stars');
  const result=await page.evaluate(async()=>{
    const {loadJournal}=await import('/js/ui/journal.js');const {loadLocalGarden}=await import('/js/ui/garden.js');
    return {journal:loadJournal(),garden:loadLocalGarden()};
  });
  assert.equal(result.journal.levels[1].wins,1);assert.equal(result.garden.wonLevels.includes(1),true);
  await page.reload();await page.waitForSelector('.atlas-entry');await page.locator('.atlas-entry').click();
  await page.getByRole('button',{name:'سجل الرحلة',exact:true}).click();
  assert.equal(await page.locator('.journal-achievement.earned').count(),1);
  await page.screenshot({path:'.arena/kingdom-journal.png'});
  for(const [width,height] of [[320,568],[390,480],[480,800]]){
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(()=>{const d=document.querySelector('.atlas-dialog').getBoundingClientRect();return d.left>=-1&&d.right<=innerWidth+1;}));
  }
  // Identity separation and local-only statistics: switching owners never copies records.
  assert.ok(await page.evaluate(async()=>{
    const {loadJournal}=await import('/js/ui/journal.js');return Object.keys(loadJournal('different-account').levels).length===0;
  }));
  await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();const {db}=await import('/js/ui/store.js');db.settings.lang='en';document.documentElement.dir='ltr';document.documentElement.lang='en';(await import('/js/ui/screens.js')).go('home');});
  await page.locator('.atlas-entry').click();
  assert.equal(await page.getByRole('button',{name:'Journey journal',exact:true}).count(),1);
  await page.getByRole('button',{name:'Journey journal',exact:true}).click();
  assert.equal(await page.locator('.journal-achievement').count(),await page.evaluate(async()=>(await import('/js/core/journal.js')).ACHIEVEMENTS.length));
  assert.deepEqual(errors,[]);
  console.log('PASS atlas: five regions, contiguous level locks, real board move, result fixture persistence/reload, achievement, account isolation and mobile bounds (not cloud sync)');
} finally {await browser.close();}
