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
 await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();window.__sound=(await import('/js/ui/sound.js')).sound;});
 const tracks=await page.evaluate(async()=>(await import('/js/config/gameplay-music.js')).GAMEPLAY_MUSIC);
 for(const track of tracks){
  await page.evaluate(url=>{const s=window.__sound;s.musicScene='gameplay';s.musicUrl=url;s.syncMusic();},track.url);
  await page.waitForFunction(()=>window.__sound.music?.readyState>=2&&!window.__sound.music.paused&&Number.isFinite(window.__sound.music.duration));
  await page.waitForFunction(()=>!window.__sound.musicMixer.fading&&window.__sound.musicMixer.outgoing===null);
  const info=await page.evaluate(()=>({duration:window.__sound.music.duration,volume:window.__sound.music.volume,loop:window.__sound.music.loop}));assert.ok(info.duration>30);assert.equal(info.volume,.4);assert.equal(info.loop,false);
 }
 await page.evaluate(()=>window.__sound.play('blast'));await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>window.__sound.music.volume),.4);
 await page.evaluate(()=>{const s=window.__sound;s.setMusicScene('lobby');});
 await page.waitForFunction(()=>window.__sound.musicMixer.fading);await page.waitForTimeout(500);
 const mid=await page.evaluate(()=>{const s=window.__sound;return {incoming:s.music.volume,outgoing:s.musicMixer.outgoing?.volume,oldPlaying:!s.musicMixer.outgoing?.paused};});assert.ok(mid.incoming>0&&mid.incoming<.3);assert.ok(mid.outgoing>0);assert.equal(mid.oldPlaying,true);
 await page.waitForFunction(()=>!window.__sound.musicMixer.fading&&window.__sound.musicMixer.outgoing===null);assert.equal(await page.evaluate(()=>window.__sound.music.volume),.3);
 await page.evaluate(()=>{const s=window.__sound;window.__oldDeck=s.music;s.music.currentTime=s.music.duration-1;s.music.dispatchEvent(new Event('timeupdate'));});
 await page.waitForFunction(()=>window.__sound.music!==window.__oldDeck);await page.waitForFunction(()=>!window.__sound.musicMixer.fading&&window.__sound.musicMixer.outgoing===null);assert.equal(await page.evaluate(()=>window.__oldDeck.paused),true);
 await page.evaluate(()=>{const s=window.__sound;s.setMusicScene('gameplay',{newRound:true});});await page.waitForFunction(()=>window.__sound.musicMixer.fading);
 await page.evaluate(()=>{window.__sound.suspend();});assert.deepEqual(await page.evaluate(()=>[window.__sound.music.paused,window.__sound.musicMixer.outgoing===null]),[true,true]);
 assert.deepEqual(errors,[]);console.log('PASS all four downloaded tracks play at .4, effects do not duck, scene transition overlaps/fades both decks, lobby loops via crossfade, suspend cleans outgoing deck');
}finally{await browser.close();}
