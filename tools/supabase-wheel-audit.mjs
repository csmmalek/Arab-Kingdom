// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
try {
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.wheel-entry');
 await page.evaluate(async()=>{
  const {supabaseWheel}=await import('/js/supabase/wheel.js');window.__wheelCalls=[];
  const uid='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';const state={uid,wallet:{coins:2000,gems:50,lives:5},inventory:{hammer:0},nextFreeAt:0,serverNow:Date.now()};
  supabaseWheel.user=async()=>uid;supabaseWheel.pending=()=>null;supabaseWheel.state=async()=>state;
  supabaseWheel.spin=async(id,paid)=>{window.__wheelCalls.push({id,paid});return {...state,requestId:'11111111-1111-4111-8111-111111111111',paid,prizeIndex:0,prize:{id:'coins150'},wallet:{...state.wallet,coins:2150,gems:paid?35:50},nextFreeAt:Date.now()+14400000,serverNow:Date.now()};};
 });
 await page.locator('.wheel-entry').click();await page.waitForFunction(()=>document.querySelector('.wheel-cloud-balance')?.textContent.includes('2000'));
 const before=await page.locator('#coins').innerText();await page.locator('.spin-btn').click();await page.waitForFunction(()=>document.querySelector('.wheel-result.show')?.textContent.includes('150'));
 assert.equal(await page.locator('#coins').innerText(),before);assert.match(await page.locator('.wheel-cloud-balance').innerText(),/2150/);
 await page.locator('.spin-btn').click();assert.equal(await page.evaluate(()=>window.__wheelCalls.length),1);await page.getByRole('button',{name:'تأكيد · 15 جوهرة',exact:true}).click();await page.waitForFunction(()=>window.__wheelCalls.length===2);assert.equal(await page.evaluate(()=>window.__wheelCalls[1].paid),true);
 await page.waitForTimeout(120);assert.match(await page.locator('.wheel-cloud-balance').innerText(),/35/);assert.deepEqual(errors,[]);
 console.log('PASS Supabase wheel UI contract: free result, isolated cloud balance, paid confirmation, no local/Firebase wallet mutation; RPC responses mocked, live database verified separately');
}finally{await browser.close();}
