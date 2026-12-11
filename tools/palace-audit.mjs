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
  await page.waitForSelector('.palace-stage[data-scene="ready"]',{timeout:60000});
  await page.screenshot({path:'.arena/home-3d.png'});
  const scene=await page.evaluate(()=>{const node=document.querySelector('.palace-stage');return {frames:node.palaceScene.frameCount,triangles:node.palaceScene.triangles,calls:node.palaceScene.drawCalls,arm:node.palaceScene.rigPose.arm};});
  assert.ok(scene.frames>0);assert.ok(scene.triangles>1000);
  await page.locator('.living-king').click({force:true});
  assert.equal(await page.evaluate(()=>document.querySelector('.palace-stage').palaceScene.waving),true);
  await page.waitForTimeout(600);assert.ok((await page.evaluate(()=>document.querySelector('.palace-stage').palaceScene.rigPose.arm))>scene.arm+.3);await page.screenshot({path:'.arena/king-wave-3d.png'});
  await page.evaluate(async()=>{window.__oldPalace=document.querySelector('.palace-stage');(await import('/js/ui/screens.js')).go('shop');});
  assert.equal(await page.evaluate(()=>window.__oldPalace.dataset.scene),'disposed');
  await page.evaluate(async()=>(await import('/js/ui/screens.js')).go('home'));
  await page.waitForSelector('.palace-stage[data-scene="ready"]',{timeout:60000});
  const hotspot=await page.locator('.living-king').boundingBox();assert.ok(hotspot.x>190,'king hit region stays on the right');
  await page.setViewportSize({width:320,height:700});await page.waitForTimeout(200);
  const play=await page.locator('.btn.big.play').boundingBox();assert.ok(play.y+play.height<=700,'start remains visible on small screen');
  await page.screenshot({path:'.arena/home-3d-small.png'});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({result:'PASS: real WebGL geometry, king wave and route disposal',...scene}));
} finally { await browser.close(); }
