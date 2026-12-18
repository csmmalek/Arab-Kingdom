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
  await page.waitForSelector('.home-profile');
  await page.locator('.home-profile').click();
  const decoded = await page.evaluate(async()=>{
    const {sound}=await import('/js/ui/sound.js'); window.__testSound=sound; const buffers=await sound.preload();
    const {SOUNDS}=await import('/js/config/sounds.js'),{AUDIO_MIX}=await import('/js/config/audio-mix.js');return {count:buffers.length,ready:buffers.filter(Boolean).length,expected:Object.keys(SOUNDS).filter(n=>n!=='music'&&AUDIO_MIX[n]?.enabled!==false).length};
  });
  assert.equal(decoded.count,decoded.expected);assert.equal(decoded.ready,decoded.expected);
  const disabled=await page.evaluate(async()=>{const{sound}=await import('/js/ui/sound.js');sound.stopAll();const buffer=await sound.load('blast');const voice=sound.voice('combo',buffer);sound.startLoop('disabled-metal','combo');sound.startLoop('non-looping-blast','blast');return {voice,active:sound.active.size,loops:sound.loops.size};});assert.deepEqual(disabled,{voice:null,active:0,loops:0});

  await page.evaluate(async()=>{(await import('/js/ui/sound.js')).sound.play('win');});
  await page.waitForTimeout(120);
  const victory=await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');return {state:sound.ctx.state,voices:sound.active.size};});
  assert.equal(victory.state,'running');assert.ok(victory.voices>0);
  const spinning=await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');sound.startLoop('propeller-flight');return sound.loops.size;});
  assert.equal(spinning,1); // The shipped downloaded rotor loop is intentionally enabled.
  await page.evaluate(()=>window.__testSound.stopAll());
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
  const lateLoop=await page.evaluate(async()=>{const{sound}=await import('/js/ui/sound.js'),{db}=await import('/js/ui/store.js');db.settings.sfx=true;const original=sound.load;let resolve;sound.load=()=>new Promise(r=>resolve=r);sound.startLoop('mute-during-decode');db.settings.sfx=false;sound.syncVolumes();db.settings.sfx=true;resolve(await original.call(sound,'blast'));await Promise.resolve();sound.load=original;return{voices:sound.active.size,loops:sound.loops.size};});assert.deepEqual(lateLoop,{voices:0,loops:0});
  assert.deepEqual(errors,[]);
  const lifecycle=await page.evaluate(async()=>{
    const {sound}=await import('/js/ui/sound.js');const {db}=await import('/js/ui/store.js');
    db.settings.music=true;db.settings.sfx=true;sound.foreground();
    await new Promise(r=>setTimeout(r,80));
    window.dispatchEvent(new Event('pagehide'));
    const hidden={paused:sound.music.paused,background:sound.background,voices:sound.active.size,loops:sound.loops.size};
    sound.syncMusic();sound.play('reward');await new Promise(r=>setTimeout(r,120));
    const staysPaused=sound.music.paused&&sound.active.size===0;
    db.settings.music=false;window.dispatchEvent(new Event('pageshow'));
    const respectsMute=sound.music.paused;
    db.settings.music=true;sound.foreground();await new Promise(r=>setTimeout(r,80));
    document.dispatchEvent(new Event('pause'));const nativePaused=sound.music.paused&&sound.background;
    return {hidden,staysPaused,respectsMute,nativePaused};
  });
  assert.equal(lifecycle.hidden.paused,true);assert.equal(lifecycle.hidden.background,true);
  assert.equal(lifecycle.hidden.voices,0);assert.equal(lifecycle.hidden.loops,0);
  assert.ok(lifecycle.staysPaused);assert.ok(lifecycle.respectsMute);assert.ok(lifecycle.nativePaused);
  console.log('PASS: all configured bundled external event sounds decoded, context running after gesture, victory voice, rotor loop cleanup, mute and background/pagehide/WebView pause respected; not a subjective listening test');
} finally { await browser.close(); }
