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
  await page.waitForSelector('.home-region-progress');
  assert.equal(await page.locator('.living-king,.garden-life,.garden-flight').count(),0);
  for(const [width,height] of [[390,844],[390,700],[320,568],[390,480]]){
    await page.setViewportSize({width,height});
    for(const lang of ['ar','en']){
      await page.evaluate(async lang=>{const {db}=await import('/js/ui/store.js');db.settings.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.documentElement.lang=lang;(await import('/js/ui/screens.js')).go('home');await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));},lang);
      const result=await page.evaluate(()=>{
        const selectors=['.home-region-progress','.atlas-entry','.garden-entry','.wheel-entry','.cards-entry','.season-entry','.events-entry','.tasks-entry','.companions-entry','.relics-entry','.home-power-light','.level-banner','.play-row','.navbar'];
        const left=document.querySelector('.home-rail-left').getBoundingClientRect(),right=document.querySelector('.home-rail-right').getBoundingClientRect();if(left.right>=innerWidth/2||right.left<=innerWidth/2)throw Error('Rails must occupy opposite physical sides');
        for(const [side,count] of [['left',4],['right',5]]){const rail=document.querySelector('.home-rail-'+side);if(rail.children.length!==count)throw Error('rail grouping invalid');if(rail.scrollWidth>rail.clientWidth+1)throw Error('horizontal overflow');rail.scrollTop=rail.scrollHeight;const last=rail.lastElementChild.getBoundingClientRect(),r=rail.getBoundingClientRect();if(last.bottom>r.bottom+1||last.top<r.top-1)throw Error('last entry unreachable');rail.scrollTop=0;}
        const rects=selectors.map(s=>{const node=document.querySelector(s),r=node.getBoundingClientRect();
          const rail=node.closest('.home-shortcuts')?.getBoundingClientRect();if(rail)return {s,r:{left:r.left,right:r.right,top:Math.max(r.top,rail.top),bottom:Math.max(Math.max(r.top,rail.top),Math.min(r.bottom,rail.bottom))}};
          return {s,r};}).filter(({r})=>r.bottom>r.top);
        const overlaps=[];
        for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
          const a=rects[i],b=rects[j];if(Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left)>1&&Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top)>1)overlaps.push([a.s,b.s]);
        }
        const nav=[...document.querySelectorAll('.navbar .nav')];if(nav.length===5&&nav[2].dataset.tab!=='home')throw new Error('Home must be central');
        const discs=[...document.querySelectorAll('.home-shortcuts .feature-disc')];if(discs.length!==9||!discs.every(n=>{const r=n.getBoundingClientRect();return Math.abs(r.width-r.height)<1&&getComputedStyle(n).borderRadius==='50%';}))throw new Error('feature circles invalid '+JSON.stringify(discs.map(n=>({r:n.getBoundingClientRect().toJSON(),radius:getComputedStyle(n).borderRadius}))));
        if(discs.some(n=>n.getBoundingClientRect().width>64))throw new Error('Side medallions must stay within redesigned 64px budget');
        return {rects:rects.map(({s,r})=>({s,top:r.top,bottom:r.bottom,left:r.left,right:r.right})),overlaps,bounds:rects.every(({r})=>r.left>=-1&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1)};
      });
      assert.deepEqual(result.overlaps,[],`${width}x${height} ${lang}`);if(!result.bounds)console.log(result.rects);assert.ok(result.bounds,`${width}x${height} ${lang} bounds`);
    }
  }
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(async()=>{const {db}=await import('/js/ui/store.js');db.settings.lang='ar';document.documentElement.dir='rtl';(await import('/js/ui/screens.js')).go('home');});
  await page.screenshot({path:'.arena/home-overlap-fixed.png'});
  assert.deepEqual(errors,[]);console.log('PASS home controls do not overlap at four mobile viewport sizes in Arabic/English');
}finally{await browser.close();}
