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
 await page.goto('http://localhost:8080/?preview=effects');await page.waitForSelector('.effects-controls');
 const decoded=await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');const {SOUNDS}=await import('/js/config/sounds.js');const rows=[];for(const name of ['rocket','propellerLoop','blast']){const buffer=await sound.load(name);rows.push({name,url:SOUNDS[name],duration:buffer?.duration,channels:buffer?.numberOfChannels});}return rows;});
 assert.ok(decoded.every(x=>x.duration>0&&x.url.includes('/action/')),JSON.stringify(decoded));
 await page.locator('.effects-stage').click();
 const flying=await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');[...document.querySelectorAll('.effects-controls button')].find(b=>b.textContent==='المروحة — الصوت الجديد').click();await Promise.resolve();await Promise.resolve();return {loops:sound.loops.size,active:sound.active.size,state:sound.ctx.state};});assert.equal(flying.loops,1);assert.ok(flying.active>0);assert.equal(flying.state,'running');
 await page.waitForTimeout(1400);assert.equal(await page.evaluate(async()=>(await import('/js/ui/sound.js')).sound.loops.size),0);
 await page.getByRole('button',{name:'المروحة — الصوت الجديد',exact:true}).click();await page.waitForTimeout(180);await page.locator('.overlay .close').click();
 assert.deepEqual(await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');return [sound.loops.size,sound.active.size];}),[0,0]);assert.deepEqual(errors,[]);console.log('PASS new source files decode, flight starts actual rotor voice, impact and close stop it',decoded);
}finally{await browser.close();}
