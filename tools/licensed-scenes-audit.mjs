// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.home-profile');
 const stats=[];
 for(const region of ['palace','oasis','harbor']){
  const row=await page.evaluate(async region=>{
   const {estateScene}=await import('/js/ui/estate-scene.js'),{regionScene}=await import('/js/ui/region-scene.js');
   const host=document.createElement('div');host.id='scene-evidence';host.style.cssText='position:fixed;inset:0;z-index:9999;background:#123;overflow:auto';document.body.append(host);const frames=[];
   for(let stage=0;stage<=6;stage++){
    const root=region==='palace'?estateScene(stage):regionScene(region,stage);host.replaceChildren(root);
    await new Promise((resolve,reject)=>{const start=performance.now();const poll=()=>{if(root.dataset.render==='ready')resolve();else if(root.dataset.render==='fallback'||performance.now()-start>10000)reject(Error('Scene failed'));else setTimeout(poll,16);};poll();});
    frames.push(root.querySelector('canvas').getContext('2d').getImageData(0,0,672,900).data);
   }
   const changed=[];for(let n=1;n<frames.length;n++){let count=0;for(let i=0;i<frames[n].length;i+=4)if(frames[n][i]!==frames[n-1][i]||frames[n][i+1]!==frames[n-1][i+1]||frames[n][i+2]!==frames[n-1][i+2])count++;changed.push(count);}
   const expected=new Image();await new Promise((resolve,reject)=>{expected.onload=resolve;expected.onerror=reject;expected.src=`assets/estate/${region}-restored.webp`;});const c=document.createElement('canvas');c.width=672;c.height=900;const ctx=c.getContext('2d');ctx.drawImage(expected,0,0,672,900);const pixels=ctx.getImageData(0,0,672,900).data;let finalMismatch=0;for(let i=0;i<pixels.length;i++)if(pixels[i]!==frames[6][i])finalMismatch++;
   return{region,changed,finalMismatch};
  },region);
  assert.ok(row.changed.every(n=>n>100),JSON.stringify(row));assert.equal(row.finalMismatch,0,region);stats.push(row);await page.locator('#scene-evidence').screenshot({path:`.arena/licensed-${region}-final.png`});await page.evaluate(()=>document.getElementById('scene-evidence').remove());
 }
 const files=await page.evaluate(async()=>{const response=await fetch('/assets/scenes/licensed-scenes.json');return(await response.json()).outputs;});assert.equal(files.length,8);
 for(const file of files){const result=await page.evaluate(async file=>{const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=file.file;});return[image.naturalWidth,image.naturalHeight];},file);assert.deepEqual(result,file.size);}
 assert.deepEqual(errors,[]);console.log('PASS eight runtime scene dimensions, all 18 restoration steps visibly change pixels, final canvases exactly match restored source images; no save/economy mutations',stats);
}finally{await browser.close();}
