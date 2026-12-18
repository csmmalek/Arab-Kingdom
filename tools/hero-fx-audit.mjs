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
  const result = await page.evaluate(async () => {
    const { heroCanvas } = await import('/js/ui/hero-canvas.js');
    const layer = document.createElement('div'); layer.style.cssText='position:fixed;width:320px;height:320px;left:0;top:0;z-index:9999'; document.body.append(layer);
    const fx = heroCanvas(layer);
    // Let the initial ResizeObserver settle before starting the pixel/freeze probe.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    fx.emit({type:'row',r:3,from:27}); fx.emit({type:'blast',cell:36,radius:2});
    const gaps=[]; let last=performance.now(), running=true;
    const sample=now=>{gaps.push(now-last);last=now;if(running)requestAnimationFrame(sample);}; requestAnimationFrame(sample);
    await new Promise(r=>setTimeout(r,320));
    fx.pause();
    const canvas=layer.querySelector('canvas'), paused=canvas.toDataURL();
    const hasPixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>0);
    await new Promise(r=>setTimeout(r,100)); const frozen=paused===canvas.toDataURL();
    fx.resume(); await new Promise(r=>setTimeout(r,100)); const moved=paused!==canvas.toDataURL();
    // نقيس الطيران وحده بعد اختبارات القراءة المكلفة من canvas، لا زمن toDataURL.
    gaps.length=0; last=performance.now();
    fx.emit({type:'col',c:3,from:27}); fx.emit({type:'blast',cell:36,radius:2});
    await new Promise(r=>setTimeout(r,1200)); running=false;
    const nodes=layer.childElementCount; fx.dispose(); const disposed=layer.childElementCount===0; layer.remove();
    gaps.sort((a,b)=>a-b);
    return {hasPixels,frozen,moved,nodes,disposed,frames:gaps.length,p95gap:gaps[Math.floor(gaps.length*.95)],maxGap:Math.max(...gaps)};
  });
  assert.ok(result.hasPixels,JSON.stringify(result)); assert.ok(result.frozen,JSON.stringify(result)); assert.ok(result.moved,JSON.stringify(result)); assert.ok(result.disposed); assert.equal(result.nodes,1);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify(result));
} finally { await browser.close(); }
