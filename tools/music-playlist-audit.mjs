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
 await page.goto('http://localhost:8093/');await page.waitForSelector('[data-track]');assert.equal(await page.locator('[data-track]').count(),4);
 for(const button of await page.locator('[data-track]').all()){
  await button.click();await page.waitForTimeout(180);await page.waitForFunction(async()=>{const {sound}=await import('/js/ui/sound.js');return sound.music?.readyState>=2&&Number.isFinite(sound.music.duration)&&sound.music.duration>30&&!sound.music.paused;});
  const state=await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');return {duration:sound.music.duration,volume:sound.music.volume,loop:sound.music.loop};});assert.ok(state.duration>30);assert.equal(state.volume,.3);assert.equal(state.loop,false);console.log('Track duration',state.duration);
 }
 await page.locator('#effect').click();await page.waitForTimeout(80);assert.equal(await page.evaluate(async()=>(await import('/js/ui/sound.js')).sound.music.volume),.3);
 const changed=await page.evaluate(async()=>{const {sound}=await import('/js/ui/sound.js');const before=sound.musicUrl;sound.music.dispatchEvent(new Event('ended'));return {before,after:sound.musicUrl};});assert.notEqual(changed.before,changed.after);
 await page.locator('#pause').click();assert.ok(await page.evaluate(async()=>(await import('/js/ui/sound.js')).sound.music.paused));
 // Actual production scene transition and settings credits.
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.play-row .play');await page.locator('.play-row .play').click();if(await page.locator('[data-start-round]').count())await page.locator('[data-start-round]').click();await page.waitForSelector('.board .piece');
 assert.equal(await page.evaluate(async()=>(await import('/js/ui/sound.js')).sound.musicScene),'gameplay');
 await page.waitForTimeout(750);await page.evaluate(async()=>{const {current}=await import('/js/ui/game-view.js');current.win();});await page.waitForSelector('.victory-overlay');await page.getByRole('button',{name:'الرئيسية',exact:true}).click();assert.equal(await page.evaluate(async()=>(await import('/js/ui/sound.js')).sound.musicScene),'lobby');assert.equal(await page.evaluate(async()=>(await import('/js/ui/sound.js')).sound.musicUrl),'assets/audio/Winter_season.mp3');
 await page.evaluate(async()=>(await import('/js/ui/screens.js')).openSettings());await page.getByRole('button',{name:'مصادر الموسيقى وحقوقها',exact:true}).click();assert.ok(await page.getByText('Kevin MacLeod (incompetech.com)',{exact:true}).isVisible());
 assert.deepEqual(errors,[]);console.log('PASS four MP3 tracks play, fixed music volume during effects, ended advances, mute, production gameplay context, preserved lobby track');
}finally{await browser.close();}
