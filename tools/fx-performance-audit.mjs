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
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.home-profile');
 const result=await page.evaluate(async()=>{
  const {heroCanvas}=await import('/js/ui/hero-canvas.js'),{setPref}=await import('/js/ui/prefs.js');
  setPref('quality','high');const layer=document.createElement('div');layer.style.cssText='position:fixed;width:320px;height:320px;top:0;left:0';document.body.append(layer);
  let reads=0;const original=layer.getBoundingClientRect.bind(layer);layer.getBoundingClientRect=()=>{reads++;return original();};
  const hero=heroCanvas(layer);for(let i=0;i<16;i++)hero.emit({type:'match',cell:i,color:'#ffd276'});
  const burstLayoutReads=reads;
  await new Promise(r=>setTimeout(r,120));layer.style.width='280px';for(let i=0;i<30&&layer.querySelector('canvas').width!==Math.round(280*Math.min(devicePixelRatio||1,1.5));i++)await new Promise(r=>requestAnimationFrame(r));
  const resized=layer.querySelector('canvas').width;
  setPref('quality','low');hero.emit({type:'blast',cell:20,radius:2});const lowWidth=layer.querySelector('canvas').width;
  hero.pause();hero.resume();hero.dispose();const canvases=layer.querySelectorAll('canvas').length;layer.remove();
  return {burstLayoutReads,resized,lowWidth,canvases,dpr:Math.min(devicePixelRatio||1,1.5)};
 });
 assert.ok(result.burstLayoutReads<=1,JSON.stringify(result));assert.equal(result.resized,Math.round(280*result.dpr));assert.equal(result.lowWidth,280);assert.equal(result.canvases,0);assert.deepEqual(errors,[]);
 console.log('PASS 16 effect emissions need at most one layout read (previously 16); resize, low-quality render scale, pause/resume/disposal',result);
}finally{await browser.close();}
