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
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.home-profile');await page.locator('.home-profile').click();
 const decoded=await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');window.__actionSound=sound;const {SOUNDS}=await import('/js/config/sounds.js');const rows=[];for(const name of ['rocket','propellerLoop','blast']){const buffer=await sound.load(name);rows.push({name,url:SOUNDS[name],duration:buffer?.duration,channels:buffer?.numberOfChannels});}return rows;});
 assert.ok(decoded.every(x=>x.duration>0&&x.url.includes('/action/')),JSON.stringify(decoded));
 const launch=async()=>{await page.evaluate(async()=>{const{createPreviewScene}=await import('/js/core/preview-scenes.js'),{startLevel}=await import('/js/ui/game-view.js');const{game,move}=createPreviewScene('propeller');(await import('/js/ui/dom.js')).closeAll();document.getElementById('stage').replaceChildren(startLevel(1,{test:true,free:true,sandboxGame:game,onExit(){}}));window.__audioMove=move;});await page.waitForTimeout(500);await page.evaluate(async()=>{const{current}=await import('/js/ui/game-view.js');window.__audioView=current;if(!current.trySwap(...window.__audioMove))throw Error('Move rejected');});};
 await launch();await page.waitForFunction(()=>window.__actionSound.loops.size>0);
 const flying=await page.evaluate(async()=>{const{sound}=await import('/js/ui/sound.js');return{active:sound.active.size,state:sound.ctx.state};});assert.ok(flying.active>0);assert.equal(flying.state,'running');
 await page.waitForFunction(()=>!window.__audioView.inputState().presenting&&!window.__audioView.game.hasPending());
 await page.waitForFunction(()=>window.__actionSound.loops.size===0,null,{timeout:6000});
 await launch();await page.waitForFunction(()=>window.__actionSound.loops.size>0);await page.evaluate(async()=>(await import('/js/ui/screens.js')).go('home'));
 await page.waitForFunction(()=>window.__actionSound.loops.size===0);assert.deepEqual(errors,[]);console.log('PASS source audio decode; actual GameView propeller starts rotor, impact and removed view stop it',decoded);
}finally{await browser.close();}
