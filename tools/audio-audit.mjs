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
  await page.waitForSelector('#audio-tests button');
  assert.equal(await page.locator('#audio-tests button').count(),12);
  const decoded = await page.evaluate(async()=>{
    const {sound}=await import('/js/ui/sound.js'); window.__testSound=sound; const buffers=await sound.preload();
    return {count:buffers.length,ready:buffers.filter(Boolean).length};
  });
  assert.equal(decoded.count,20);assert.equal(decoded.ready,20);
  await page.getByRole('button',{name:'الفوز',exact:true}).click();
  await page.waitForTimeout(120);
  const victory=await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');return {state:sound.ctx.state,voices:sound.active.size};});
  assert.equal(victory.state,'running');assert.ok(victory.voices>0);
  const spinning=await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');[...document.querySelectorAll('#audio-tests button')].find(b=>b.textContent==='المروحة').click();return sound.loops.size;});
  assert.equal(spinning,1);
  await page.waitForFunction(()=>window.__testSound.loops.size===0,null,{timeout:6000});
  assert.equal(await page.evaluate(async()=>(await import('/js/ui/sound.js')).sound.loops.size),0);
  const budget=await page.evaluate(async()=>{
    const {sound}=await import('/js/ui/sound.js');sound.stopAll();const buffer=await sound.load('blast');
    for(let i=0;i<24;i++)sound.voice('blast',buffer);
    const maximum=sound.active.size;sound.voice('win',await sound.load('win'));
    const priority=sound.active.size;sound.stopAll();const stop=sound.startLoop('cancel-before-decode');stop();
    return {maximum,priority,loops:sound.loops.size};
  });
  assert.deepEqual(budget,{maximum:10,priority:1,loops:0});
  await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');const {db}=await import('/js/ui/store.js');sound.stopAll();db.settings.sfx=false;sound.play('blast');sound.startLoop('muted');});
  await page.waitForTimeout(100);
  assert.deepEqual(await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');return [sound.active.size,sound.loops.size];}),[0,0]);
  assert.deepEqual(errors,[]);
  console.log('PASS: 20 PCM sounds decoded, context running after gesture, victory voice, rotor stop, mute respected; not a subjective listening test');
} finally { await browser.close(); }
