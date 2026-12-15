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
 await page.goto('http://localhost:8080/opening-studio.html');
 const report=await page.evaluate(async()=>{
  const {OpeningScene}=await import('/src/chest/OpeningScene.js');const {ChestAnimationController}=await import('/src/chest/ChestAnimationController.js');const {CHEST_PROFILES,RARITIES}=await import('/src/chest/profiles.js');
  const host=document.createElement('div');host.style.cssText='width:320px;height:320px';document.body.append(host);const results=[];
  for(const [profile,rarity] of [...Object.keys(CHEST_PROFILES).map(p=>[p,'COMMON']),...Object.keys(RARITIES).map(r=>['arabian',r])]){
   const c=new ChestAnimationController(),s=new OpeningScene(host,{controller:c,profile,rarity,low:true});await s.load();c.activate();for(let i=0;i<60;i++)c.update(100);await new Promise(r=>setTimeout(r,300));
   const top=s.model.getObjectByName('Chest_Top');if(!top)throw Error('missing top');results.push({profile,rarity,state:c.state,...s.stats()});c.dispose();s.dispose();if(host.querySelector('canvas'))throw Error('canvas leak');
  }
  const c=new ChestAnimationController(),s=new OpeningScene(host,{controller:c,profile:'crystal',rarity:'EPIC',low:true,isPack:true});await s.load();await s.setCard('/assets/cards/set_01_c06.webp','EPIC');c.activate();c.skip();await new Promise(r=>setTimeout(r,500));if(!s.cards.texture)throw Error('missing actual card texture');results.push({cards:true,...s.stats()});s.dispose();c.dispose();host.remove();
  const ctx=new OfflineAudioContext(2,44100,44100),manifest=await (await fetch('/assets/sounds/manifest.json')).json(),audio=[];
  for(const file of manifest){const buffer=await ctx.decodeAudioData(await (await fetch('/'+file.file)).arrayBuffer());const samples=buffer.getChannelData(0);let peak=0;for(let i=0;i<samples.length;i++)peak=Math.max(peak,Math.abs(samples[i]));if(peak<.001)throw Error('silent '+file.file);audio.push({file:file.file,duration:buffer.duration,peak});}
  return {results,audio};
 });assert.equal(report.results.length,12);assert.equal(report.audio.length,11);assert.deepEqual(errors,[]);
 const {writeFileSync}=await import('node:fs');writeFileSync('.arena/opening-matrix-results.json',JSON.stringify(report,null,2));console.log('PASS six GLBs, five VFX tiers, real card texture, twelve scene disposals and eleven non-silent decoded OGGs');
}finally{await browser.close();}
