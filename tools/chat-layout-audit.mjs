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
  const fs=await import('node:fs/promises');
  const {execFileSync}=await import('node:child_process');
  const base=execFileSync('git',['show','45da893:css/style.css'],{encoding:'utf8'});
  const current=await fs.readFile('css/style.css','utf8');
  const patch=current.slice(current.indexOf('/* الدردشة: قاعدة flex'));
  await page.setContent(`<html dir="rtl"><head></head><body><div id="app"><section class="screen lobby chat"><header class="topbar" style="height:60px;flex-shrink:0">الموارد</header><main><div class="chat-body"><div class="tabs chat-tabs"><button class="btn">فريقي</button><button class="btn">خاص</button><button class="btn">العامة</button></div><div class="row"></div><div class="chat-msgs"><p>اختبار مساحة الرسائل</p></div><div class="stickers"></div><div class="chat-composer"><button class="chat-tool">😊</button><input class="chat-input" placeholder="اكتب رسالة"><button class="chat-tool send">➤</button><button class="chat-tool">♥</button></div></div></main><nav class="navbar" style="height:70px;flex-shrink:0">التنقل</nav></section></div></body></html>`);
  await page.addStyleTag({content:base+'\n'+patch});
  for(const height of [844,480,400]){
   await page.setViewportSize({width:390,height});
   const layout=await page.evaluate(()=>{const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom};};return {tabs:[...document.querySelectorAll('.chat-tabs button')].map(n=>n.getBoundingClientRect().y),messages:box('.chat-msgs'),input:box('.chat-input'),composer:box('.chat-composer')};});
   assert.equal(new Set(layout.tabs).size,1,'tabs remain on one row');
   assert.ok(layout.messages.height>65,'message pane must not collapse');
   assert.ok(layout.input.width>80,'usable input');assert.ok(layout.composer.bottom<=height,'composer visible');
  }
  assert.deepEqual(errors,[]);console.log('PASS Firebase chat layout at 390x844, 390x480 and 390x400 (keyboard-size viewport fixture; no backend simulation)');
} finally { await browser.close(); }
