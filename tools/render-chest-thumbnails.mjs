// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
import {mkdirSync} from 'node:fs';
try{
 const page=await browser.newPage({viewport:{width:360,height:360}});await page.goto('http://localhost:8080/index.html');mkdirSync('.arena/vault-thumbs',{recursive:true});
 for(const profile of ['wooden','silver','crystal','golden','arabian']){
  await page.evaluate(async profile=>{
   const {OpeningScene}=await import('/src/chest/OpeningScene.js'),{ChestAnimationController}=await import('/src/chest/ChestAnimationController.js');
   window.__thumb?.dispose();const host=document.createElement('div');host.id='thumb';host.style.cssText='position:fixed;inset:0;width:360px;height:360px;z-index:99999';document.body.append(host);
   const controller=new ChestAnimationController({reducedMotion:true});window.__thumb=new OpeningScene(host,{controller,profile,low:false,reduced:true});await window.__thumb.load();
  },profile);
  await page.waitForTimeout(200);await page.locator('#thumb canvas').screenshot({path:`.arena/vault-thumbs/${profile}.png`});await page.evaluate(()=>{window.__thumb.dispose();document.querySelector('#thumb').remove();});
 }
 console.log('Rendered five thumbnails from the actual shipped GLB models. Convert PNGs to WebP before shipping.');
}finally{await browser.close();}
