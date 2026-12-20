// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
import fs from 'node:fs';
fs.mkdirSync('art-review/web-user-art',{recursive:true});
try {
 const origin=process.env.PREVIEW_ORIGIN||'http://127.0.0.1:8090';
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Isolated browser profile, deny all remote traffic: no cloud account mutations.
 await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 await page.goto(origin+'/index.html');await page.waitForSelector('.home-profile');
 await page.evaluate(async()=>{
  const {db}=await import('/js/ui/store.js');
  db.overrides.levels[1]={moves:30,goals:[{type:'lion',count:999}],blockers:[],specials:['rocketH','rocketV','propeller','tnt','light'].map((type,c)=>({type,r:2,c:c+1}))};
  (await import('/js/ui/screens.js')).play(1,{test:true});
 });
 await page.waitForSelector('.piece .gem');
 await page.waitForFunction(()=>[...document.querySelectorAll('.piece img')].every(i=>i.complete&&i.naturalWidth>0));
 const assets=await page.locator('.piece img').evaluateAll(nodes=>[...new Set(nodes.map(i=>new URL(i.src).pathname))]);
 for(const name of ['rocket-row','rocket-column','propeller','tnt','rainbow'])assert.ok(assets.includes('/assets/pieces-user-royal/'+name+'.png'),name+' not rendered');
 assert.ok(assets.every(path=>path.startsWith('/assets/pieces-user-royal/')),'Mixed old/new board art');
 await page.screenshot({path:'art-review/web-user-art/board-preview.png'});
 // Exercise the actual flight presenter, without spending any inventory or resolving a cloud round.
 const flight=await page.evaluate(async()=>{
  const {boosterFX}=await import('/js/ui/booster-fx.js');
  const layer=document.createElement('div');layer.style.cssText='position:fixed;left:20px;top:150px;width:320px;height:320px;pointer-events:none;z-index:9999';document.body.append(layer);
  const fx=boosterFX(layer,layer);
  fx.effect({type:'fly',from:9,to:46,carry:'tnt'});
  await new Promise(r=>setTimeout(r,150));
  const images=[...layer.querySelectorAll('.boost-propeller img')];
  const result={sources:images.map(i=>new URL(i.src).pathname),decoded:images.every(i=>i.complete&&i.naturalWidth>0),rotors:layer.querySelectorAll('.flight-rotor').length};
  fx.dispose();layer.remove();return result;
 });
 assert.deepEqual(flight.sources,['/assets/pieces-user-royal/propeller.png','/assets/pieces-user-royal/tnt.png']);
 assert.equal(flight.decoded,true);assert.equal(flight.rotors,0);
 assert.deepEqual(errors,[]);
 fs.writeFileSync('docs/qa/web-user-art-browser.json',JSON.stringify({scope:'Isolated Chromium 390x844; locally injected test level, all remote traffic blocked. No cloud writes. Not physical Android acceptance.',boardAssets:assets,pageErrors:errors,allFivePowersRendered:true,screenshot:'art-review/web-user-art/board-preview.png',flightPresenterProbe:flight,flightVisualAcceptance:false},null,2)+'\n');
 console.log('PASS actual board rendered five powers and user gems; no page errors; no cloud traffic.');
} finally {await browser.close();}
