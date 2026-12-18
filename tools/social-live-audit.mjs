// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
try{
 const page=await browser.newPage();await page.route('**/js/cloud/client.js',route=>route.fulfill({contentType:'text/javascript',body:"export const getCloudState=()=>window.__state;"}));
 await page.route('**/js/supabase/client.js',route=>route.fulfill({contentType:'text/javascript',body:"export const getSupabase=async()=>window.__client;"}));
 await page.goto('http://localhost:8080/README.md');
 const result=await page.evaluate(async()=>{
  window.__state={user:{uid:'alice'}};const stage=document.createElement('div');stage.id='stage';document.body.append(stage);let visible=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>!visible});const channels=[],removed=[];window.__client={channel(name){const c={name,events:[],on(_e,filter,fn){this.events.push({filter,fn});return this;},subscribe(fn){this.status=fn;return this;}};channels.push(c);return c;},async removeChannel(c){removed.push(c);}};
  const {watchSocial}=await import('/js/cloud/social-live.js'),root=document.createElement('div');document.body.append(root);let reads=0,active=0,max=0;
  const wait=ms=>new Promise(r=>setTimeout(r,ms));const watch=watchSocial(root,async()=>{reads++;max=Math.max(max,++active);await wait(30);active--;},{fallbackMs:500});
  await wait(180);const first=reads;for(let i=0;i<30;i++)channels[0].events[0].fn();await wait(180);const storm=reads-first;
  visible=false;document.dispatchEvent(new Event('visibilitychange'));const hiddenCount=reads;await wait(600);const hiddenReads=reads-hiddenCount;
  visible=true;document.dispatchEvent(new Event('visibilitychange'));await wait(180);const resumed=channels.length;
  window.__state={user:{uid:'bob'}};document.dispatchEvent(new Event('supabase:auth'));const oldCount=reads;channels[0].events[0].fn();await wait(180);const staleReads=reads-oldCount;
  watch.dispose();root.remove();const modal=document.createElement('div');document.body.append(modal);watchSocial(modal,async()=>{}, {fallbackMs:500});await wait(40);const beforeDetach=removed.length;modal.remove();await wait(40);const modalCleanup=removed.length-beforeDetach;return {modalCleanup,first,storm,max,hiddenReads,resumed,staleReads,removed:removed.length,allScoped:channels.slice(0,2).every(c=>c.name.startsWith('social:alice:')),noDeletes:channels.every(c=>c.events.every(e=>['INSERT','UPDATE'].includes(e.filter.event)))};
 });
 assert.equal(result.modalCleanup,1);assert.equal(result.first,1);assert.equal(result.storm,1);assert.equal(result.max,1);assert.equal(result.hiddenReads,0);assert.equal(result.resumed,2);assert.equal(result.staleReads,0);assert.equal(result.removed,3);assert.equal(result.allScoped,true);assert.equal(result.noDeletes,true);console.log('PASS social listener lifecycle: coalesced invalidations, no overlap, hidden pause, foreground reconnect, account-switch isolation and cleanup. Mocked SDK, real browser DOM.',result);
}finally{await browser.close();}
