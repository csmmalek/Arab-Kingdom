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
  const failed=[];page.on('response',res=>{if(res.status()>=400)failed.push(`${res.status()} ${res.url()}`);});
  await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.living-king');
  let checked=0;
  async function images(){
   await page.waitForFunction(()=>[...document.images].every(i=>i.complete));
   const broken=await page.locator('img').evaluateAll(nodes=>nodes.filter(n=>!n.naturalWidth).map(n=>n.src));
   assert.deepEqual(broken,[]);checked+=await page.locator('img').count();
  }
  for(const name of ['home','shop','chat','clans','leaders']){
   await page.evaluate(async name=>(await import('/js/ui/screens.js')).go(name),name);await images();
  }
  await page.evaluate(async()=>(await import('/js/ui/screens.js')).go('home'));
  await page.getByRole('button',{name:'المهام',exact:true}).click();await images();
  const tasks=await page.locator('.dialog-body').innerText();assert.ok(tasks.includes('250'));assert.ok(tasks.includes('10'));
  assert.deepEqual(failed,[]);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({result:'PASS visible icons and task modal, no HTTP failures',imageInstances:checked,note:'No assertion of online deployment, task reward completeness or release signing'}));
} finally { await browser.close(); }
