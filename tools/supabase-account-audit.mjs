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
  await page.locator('.home-profile').click();await page.getByRole('button',{name:'ملف Supabase الجديد',exact:true}).click();
  await page.waitForSelector('.supabase-account input[type=email]');
  assert.equal(await page.locator('.supabase-account input[type=password]').count(),1);
  assert.ok((await page.locator('.supabase-account').textContent()).includes('لم تُنقل بعد'));
  const before=await page.evaluate(async()=>JSON.stringify((await import('/js/ui/store.js')).me()));
  await page.getByRole('button',{name:'تسجيل الدخول',exact:true}).click();
  assert.equal(await page.evaluate(async()=>JSON.stringify((await import('/js/ui/store.js')).me())),before);
  await page.screenshot({path:'.arena/supabase-account.png'});
  const network=await page.evaluate(async()=>{
    const {SUPABASE}=await import('/js/config/supabase.js');
    try{const r=await fetch(SUPABASE.url+'/rest/v1/ak_wallets?select=uid',{headers:{apikey:SUPABASE.publishableKey},signal:AbortSignal.timeout(8000)});return {status:r.status};}catch{return {unreachable:true};}
  });
  await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();});
  assert.deepEqual(errors,[]);console.log('PASS local Supabase SDK loads, account form/required-input validation, no Firebase wallet mutation; anonymous HTTP probe:',network);
}finally{await browser.close();}
