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
  await page.goto('http://localhost:8080/complete-preview.html');
  await page.waitForSelector('#scene option', {state:'attached'});
  assert.equal(await page.locator('#scene option').count(),20);
  assert.equal(await page.locator('.asset').count(),5);
  await page.clock.install(); await page.clock.pauseAt(new Date(Date.now()+50));
  for(const [id,time,file] of [['tnt',410,'tnt'],['propeller',570,'propeller'],['light',850,'light'],['light+light',800,'double-light'],['rocketH+tnt',700,'rocket-bomb']]) {
    await page.selectOption('#scene',id);
    await page.getByRole('button',{name:'▶ تشغيل المثال',exact:true}).click({force:true});
    await page.clock.runFor(time); await page.evaluate(()=>scrollTo(0,0)); await page.screenshot({path:`.arena/complete-${file}.png`});
    await page.evaluate(()=>window.previewLab.setScene('normal'));
  }
  const before=await page.evaluate(()=>window.previewLab.game.moves);
  await page.getByRole('button',{name:'▶ تشغيل المثال',exact:true}).click({force:true});
  await page.clock.runFor(30000);
  const after=await page.evaluate(()=>({moves:window.previewLab.game.moves,busy:window.previewLab.busy}));
  assert.equal(after.moves,before-1); assert.equal(after.busy,false);
  const ids=await page.locator('#scene option').evaluateAll(nodes=>nodes.map(n=>n.value));
  for(const id of ids){
    await page.evaluate(id=>{window.previewLab.setScene(id);window.previewLab.play();},id);
    let steps=0;
    while(await page.evaluate(()=>window.previewLab.busy)){
      assert.ok(steps++<60,`scenario completed: ${id}`);
      await page.clock.fastForward(1500);
    }
    assert.equal(await page.evaluate(()=>window.previewLab.game.moves),39,`one actual move: ${id}`);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: actual normal move and cascades, five helpers, ten combo choices, sampled combo effects, no browser errors');
} finally { await browser.close(); }
