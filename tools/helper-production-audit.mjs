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
  const result = await page.evaluate(async () => {
    const {boosterFX}=await import('/js/ui/booster-fx.js');
    const board=document.createElement('div');board.style.cssText='position:fixed;inset:0;width:320px;height:320px';
    const layer=document.createElement('div');layer.style.cssText='position:absolute;inset:0';board.append(layer);document.body.append(board);
    const fx=boosterFX(layer,board);
    fx.effect({type:'fly',from:0,to:63,carry:'tnt'});
    await new Promise(r=>setTimeout(r,120));
    const body=layer.querySelector('.flight-body'),rotor=layer.querySelector('.flight-rotor'),cargo=layer.querySelector('.flight-cargo');
    const separate=!!body&&!!rotor&&!!cargo&&getComputedStyle(body).animationName==='none'&&getComputedStyle(rotor).animationName==='rotor-perspective';
    const loaded=[body,rotor,cargo].every(n=>n?.complete&&n.naturalWidth>0);
    function hasAlpha(img,from,to){
      const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const g=c.getContext('2d');g.drawImage(img,0,0);
      return g.getImageData(0,from,c.width,to-from).data.some((v,i)=>i%4===3&&v>0);
    }
    const cleanLayers=!hasAlpha(rotor,Math.ceil(rotor.naturalHeight*110/301)+3,rotor.naturalHeight)&&!hasAlpha(body,0,Math.floor(body.naturalHeight*100/301)-3);

    fx.effect({type:'blast',cell:27,radius:8});fx.effect({type:'zap',from:27,to:[0,7,56,63]});
    const canvas=layer.querySelector('canvas');
    // Sample animation frames rather than a wall-clock timeout that can miss the entire
    // effect when a busy CI host resumes the task after the effect has already expired.
    const pixels=await new Promise(resolve=>{
      let frames=0;
      const sample=()=>{
        const visible=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>0);
        if(visible||++frames>=30)resolve(visible);else requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    fx.dispose();const cleared=layer.childElementCount===0;board.remove();
    return {separate,loaded,cleanLayers,pixels,cleared};
  });
  assert.deepEqual(result,{separate:true,loaded:true,cleanLayers:true,pixels:true,cleared:true});
  assert.deepEqual(errors,[]);console.log('PASS production helper sprites, independent rotor, cargo, nova/lightning render and disposal',result);
} finally {await browser.close();}
