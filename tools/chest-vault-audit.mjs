// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
// Browser uses an isolated network fixture; SQL semantics are separately exercised in vault-sql-audit.
const uid='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
try {
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],calls=[];page.on('pageerror',e=>errors.push(e.message));
 const user={id:uid,email:'vault@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email',providers:['email']},user_metadata:{name:'Vault audit'}};
 await page.addInitScript(user=>{const enc=x=>btoa(JSON.stringify(x));localStorage.setItem('arab-kingdom-supabase-auth-v1',JSON.stringify({access_token:enc({alg:'HS256'})+'.'+enc({sub:user.id,exp:4102444800})+'.fixture',refresh_token:'fixture',expires_at:4102444800,expires_in:3600,token_type:'bearer',user}));},user);
 const stamp=Date.now(),rewards=[{coins:150},{coins:400,hammer:1},{coins:800,gems:5,arrow:1},{coins:1500,gems:10,cannon:1},{coins:2500,gems:20,shuffle:2}];
 const state={uid,serverNow:new Date(stamp).toISOString(),verifiedWins:50,keys:2,chests:['COMMON','RARE','EPIC','LEGENDARY','MYTHICAL'].map((rarity,i)=>({tier:i+1,rarity,wins:[5,15,30,50,75][i],seconds:[300,1800,7200,14400,28800][i],rewards:rewards[i],earned:i<4,unlockAt:i===1?new Date(stamp+1800000).toISOString():i===2?new Date(stamp-1000).toISOString():null,openedAt:i===3?new Date(stamp).toISOString():null}))};
 const receipts=new Map();let uncertain=true;
 await page.route('https://*.supabase.co/**',async route=>{const req=route.request(),path=new URL(req.url()).pathname;let p={};try{p=req.postDataJSON()||{};}catch{}let result={},status=200;
  if(path==='/auth/v1/user')result=user;
  else if(path.endsWith('/ak_vault_state')){state.serverNow=new Date().toISOString();result=state;}
  else if(path.endsWith('/ak_vault_action')){calls.push(p);if(receipts.has(p.p_request_id))result={...receipts.get(p.p_request_id),duplicate:true};else {const chest=state.chests[p.p_tier-1];if(p.p_action==='start')chest.unlockAt=new Date(Date.now()+300000).toISOString();else{chest.openedAt=new Date().toISOString();if(p.p_action==='key')state.keys--;}
   result={uid,requestId:p.p_request_id,tier:p.p_tier,action:p.p_action,rewards:p.p_action==='start'?{}:chest.rewards,duplicate:false};receipts.set(p.p_request_id,result);
   if(uncertain){uncertain=false;status=503;result={code:'FIXTURE_NETWORK_UNCERTAIN',message:'Response lost after commit'};}
  }}else if(path.endsWith('/ak_init_player')||path.endsWith('/ak_player_profile'))result={uid,playerId:1000001,name:'Vault audit',avatar:3,level:51,coins:500,gems:50,lives:5,inventory:{hammer:0,arrow:0,cannon:0,shuffle:0}};
  else if(path.endsWith('/ak_community'))result={uid,config:{}};
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(result),headers:{'Access-Control-Allow-Origin':'*'}});
 });
 await page.goto('http://localhost:8080/index.html');await page.waitForSelector('.home-profile');
 await page.evaluate(async uid=>(await import('/js/ui/chest-vault.js')).openChestVault(uid),uid);await page.waitForSelector('[data-vault-tier="5"]');
 for(const [tier,phase]of [[1,'sealed'],[2,'unlocking'],[3,'ready'],[4,'opened'],[5,'locked']])assert.equal(await page.locator(`[data-vault-tier="${tier}"]`).getAttribute('data-vault-state'),phase);
 assert.equal(await page.locator('[data-vault-tier="5"] button').count(),0);assert.equal(await page.locator('[data-vault-tier="3"] [data-vault-action="key"]').count(),0);
 await page.waitForTimeout(700);await page.screenshot({path:'.arena/chest-vault.png'});
 await page.locator('[data-vault-tier="1"] [data-vault-action="start"]').click();await page.locator('[data-vault-action="pending"]').waitFor();await page.locator('[data-vault-action="pending"]').click();await page.waitForSelector('[data-vault-tier="1"][data-vault-state="unlocking"]');assert.equal(calls.length,2);assert.equal(calls[0].p_request_id,calls[1].p_request_id);
 await page.locator('[data-vault-tier="2"] [data-vault-action="key"]').click();await page.getByRole('button',{name:'استخدم مفتاحًا',exact:true}).click();await page.waitForSelector('.opening-overlay');await page.waitForFunction(()=>!document.querySelector('.opening-primary')?.disabled);await page.getByRole('button',{name:'تخطي الحركة',exact:true}).click();await page.locator('.opening-rewards:visible').waitFor();assert.match(await page.locator('.opening-rewards').innerText(),/400/);assert.equal(state.keys,1);assert.equal(calls.length,3);
 await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();});
 await page.context().setOffline(true);await page.evaluate(async uid=>(await import('/js/ui/chest-vault.js')).openChestVault(uid),uid);await page.getByRole('button',{name:'إعادة المحاولة',exact:true}).waitFor();assert.equal(await page.locator('[data-vault-action]').count(),0);assert.equal(calls.length,3);
 assert.deepEqual(errors,[]);console.log('PASS network-fixture browser: five chest states, locked/claimed controls, no key wastage when ready, uncertain receipt same-ID retry, 3D acknowledged reward, offline no grant');
}finally{await browser.close();}
