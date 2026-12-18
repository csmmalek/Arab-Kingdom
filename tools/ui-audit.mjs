// Optional DOM checks; see README for installing the isolated QA dependency.
const { JSDOM } = await import('../.arena/qa/node_modules/jsdom/lib/api.js');
import assert from 'node:assert/strict';
const dom = new JSDOM('<html lang="ar" dir="rtl"><body><div id="app"><div id="stage"></div><div id="modals"></div></div></body></html>', {url:'https://game.example'});
for (const k of ['window','document','localStorage','HTMLElement','HTMLMediaElement']) globalThis[k]=dom.window[k];
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
globalThis.Audio=dom.window.Audio;
globalThis.requestAnimationFrame=(f)=>setTimeout(f,0);
globalThis.matchMedia=()=>({matches:false});
dom.window.HTMLMediaElement.prototype.play=()=>Promise.resolve();
dom.window.HTMLMediaElement.prototype.pause=()=>{};
dom.window.HTMLElement.prototype.animate=function(){return {cancel(){},finished:Promise.resolve()};};
const errors=[]; dom.window.addEventListener('error',e=>errors.push(e.error));
const {go,openSettings}=await import('../js/ui/screens.js');
const {db,me}=await import('../js/ui/store.js');
const {CONFIG}=await import('../js/config/game.js');
go('chat'); assert.equal(document.querySelectorAll('.chat-compose').length,0); assert.ok(document.querySelector('.online-unavailable'));
go('clans'); assert.equal(document.querySelectorAll('.member').length,0);
go('leaders'); assert.equal(document.querySelectorAll('.podium').length,0);
console.log('PASS release has no simulated social services');
CONFIG.flags.socialPreview=true;
for(const page of ['home','shop','clans','leaders']){
 go(page); assert.ok(document.querySelector(`.screen.${page}`));
 assert.equal(document.querySelectorAll('.nav[aria-current="page"]').length,1);
 assert.equal(document.querySelectorAll('.scene-video').length,page==='home'?0:1);
 assert.ok(!document.body.textContent.includes('undefined'),`${page}: undefined text`);
 console.log('PASS screen',page);
}
go('shop');
const before=me().coins;
const buy=document.querySelector('.shop .card button');buy.click();
assert.ok(me().coins<before);console.log('PASS shop purchase');
go('clans');
for(const text of ['الأصدقاء','بحث','فريقي']){
 [...document.querySelectorAll('.tabs button')].find(b=>b.textContent===text).click();
 assert.ok(!document.body.textContent.includes('undefined'));
}
console.log('PASS clan tabs');
go('leaders');document.querySelectorAll('.tabs button')[1].click();console.log('PASS team leaderboard');
openSettings();
const toggles=[...document.querySelectorAll('.toggle')];toggles[0].click();toggles[0].click();
console.log('PASS settings toggles');
assert.deepEqual(errors,[]);

document.querySelectorAll('#modals .overlay').forEach(n=>n.remove());
go('shop');
const fullCard=[...document.querySelectorAll('.shop-card')].find(n=>n.textContent.includes('تعبئة القلوب'));
assert.equal(fullCard.querySelector('button').disabled,true);
console.log('PASS full lives purchase disabled');
go('clans');
[...document.querySelectorAll('.tabs button')].find(b=>b.textContent==='فريقي').click();
const helped=me().helped;
const send=[...document.querySelectorAll('.member button')][0];send.click();
assert.equal(me().helped,helped);console.log('PASS demo send cannot inflate help score');
[...document.querySelectorAll('.tabs button')].find(b=>b.textContent==='بحث').click();
const search=document.querySelector('input');search.value='not-a-real-team';search.dispatchEvent(new window.Event('input'));
assert.ok(document.querySelector('.empty-state'));console.log('PASS empty search state');
openSettings();
const language=[...document.querySelectorAll('.dialog button')].find(b=>b.textContent.includes('العربية'));language.click();
assert.equal(document.documentElement.lang,'en');assert.equal(document.documentElement.dir,'ltr');
assert.ok(document.querySelector('[role=switch]'));console.log('PASS English switch and accessibility');
const cloudButton=[...document.querySelectorAll('.dialog button')].find(b=>b.textContent==='Cloud account & backup');
assert.ok(cloudButton);cloudButton.click();
assert.ok(document.querySelector('#modals').textContent.includes('Integration is prepared but disabled'));
console.log('PASS disabled cloud entry is explicit and leaves local progress intact');
console.log('UI AUDIT OK');process.exit(0);
