// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CARD_FILES} from '../js/resources/card-manifest.js';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
const uid='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',bob='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',clanId='cccccccc-cccc-4ccc-cccc-cccccccccccc';
try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],legacy=[],calls=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/firebase|gstatic|identitytoolkit|firestore.googleapis|netlify.*\/api/.test(r.url()))legacy.push(r.url());});
 const user={id:uid,email:'test@example.invalid',aud:'authenticated',role:'authenticated',email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{provider:'email',providers:['email']},user_metadata:{name:'لاعب التجربة'}};
 const profile={uid,playerId:1000001,name:'لاعب التجربة',avatar:3,bio:'',level:1,stars:0,lives:5,lifeAt:Date.now(),coins:2000,gems:150,renameCards:1,inventory:{hammer:2,arrow:1,cannon:0,shuffle:1},clanId:'',clanRole:'',cosmetic:''};
 const s={uid,dust:0,sets:[],season:'2026-12',points:500,tiers:[],cosmetics:[],equipped:'',cards:{},wallet:{coins:2000,gems:150}};let clan=null,friends=[],messages=[],notifications=[],failProfile=false,settlements=0,adminDenied=false,requestFails=false,adminOrdersFail=false,staffFailOnce=false,staffRole='owner';
 await page.addInitScript(({user})=>{const b64=x=>btoa(JSON.stringify(x));const token=b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:user.id,exp:4102444800})+'.dummy';localStorage.setItem('arab-kingdom-supabase-auth-v1',JSON.stringify({access_token:token,refresh_token:'mock-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user}));},{user});
 await page.route('https://*.supabase.co/**',async route=>{const req=route.request(),url=new URL(req.url());let p={};try{p=req.postDataJSON()||{};}catch{}calls.push({path:url.pathname,data:p});let result={};
  if(staffFailOnce&&url.pathname.endsWith('/ak_admin_console')&&p.p_op==='adjustLives'){staffFailOnce=false;await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({code:'503',message:'Synthetic uncertain response'}),headers:{'Access-Control-Allow-Origin':'*'}});return;}
  if(adminOrdersFail&&url.pathname.endsWith('/ak_community')&&p.p_op==='adminOrders'){await route.fulfill({status:500,contentType:'application/json',body:JSON.stringify({code:'42702',message:'Synthetic orders failure'}),headers:{'Access-Control-Allow-Origin':'*'}});return;}
  if(url.pathname.endsWith('/ak_community')&&((adminDenied&&p.p_op==='adminState')||(requestFails&&p.p_op==='requestAdmin'))){await route.fulfill({status:adminDenied&&p.p_op==='adminState'?403:503,contentType:'application/json',body:JSON.stringify({code:p.p_op==='adminState'?'42501':'503',message:p.p_op==='adminState'?'Admin required':'Synthetic request outage'}),headers:{'Access-Control-Allow-Origin':'*'}});return;}
  if(failProfile&&url.pathname.endsWith('/ak_player_profile')){await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Synthetic profile outage'}),headers:{'Access-Control-Allow-Origin':'*'}});return;}
  if(url.pathname.endsWith('/functions/v1/verify-round')){settlements++;profile.level=2;profile.coins=2090;result={uid,sessionId:p.sessionId,duplicate:false};}
  else if(url.pathname==='/auth/v1/user')result=user;
  else if(url.pathname.endsWith('/ak_init_player')||url.pathname.endsWith('/ak_player_profile'))result={...profile};
  else if(url.pathname.endsWith('/ak_inbox')){if(p.p_op==='state'){const items=notifications.filter(n=>n.uid===uid);result={unread:items.filter(n=>!n.readAt).length,items};}else if(p.p_op==='read'){const item=notifications.find(n=>n.id===p.p_data.id&&n.uid===uid);assert.ok(item);item.readAt=item.readAt||new Date().toISOString();result={id:item.id,read:true};}}
  else if(url.pathname.endsWith('/ak_level_admin')){result=p.p_op==='state'?{level:p.p_data.level,moves:26,revision:1}:{id:p.p_data.id,duplicate:false};}
  else if(url.pathname.endsWith('/ak_event_admin')){result=p.p_op==='state'?{period:'W2026-51',startsAt:'2026-12-14T00:00:00Z',endsAt:'2026-12-21T00:00:00Z',revision:0,thresholds:[200,600,1200,2400,4000],coins:[100,200,300,400,500],gems:[2,4,6,8,10]}:{id:p.p_data.id,duplicate:false};}
  else if(url.pathname.endsWith('/ak_admin_console')){switch(p.p_op){case 'capabilities':result={role:staffRole,owner:staffRole==='owner',players:true,lives:staffRole==='owner'||staffRole==='economy',roles:staffRole==='owner',logs:staffRole==='owner'||staffRole==='auditor',health:true,notifications:staffRole==='owner'||staffRole==='moderator'};break;case 'health':result={database:'reachable',serverTime:'2026-12-10T00:00:00Z',walletRealtime:true,socialRealtime:true};break;case 'players':result=[{uid:bob,name:'صديق جديد',playerId:1000002,lives:2,level:1}];break;case 'roles':case 'logs':result=[];break;case 'sendNotification':if(!notifications.some(n=>n.id===p.p_data.id))notifications.push({...p.p_data,uid:p.p_data.targetUid,createdAt:new Date().toISOString(),readAt:null});result={id:p.p_data.id,duplicate:false};break;case 'adjustLives':case 'setRole':result={id:p.p_data.id,duplicate:false};break;}}
  else if(url.pathname.endsWith('/ak_collection')){
   if(!p.p_op||p.p_op==='state')result=s;
   else {if(p.p_op==='pack'){s.cards['1']=(s.cards['1']||0)+1;s.wallet.gems-=20;}result={uid,requestId:p.p_request_id,operation:p.p_op,duplicate:false,cards:p.p_op==='pack'?[1]:undefined};}
  }else if(url.pathname.endsWith('/ak_begin_configured_round')){result={uid,id:'dddddddd-dddd-4ddd-dddd-dddddddddddd',level:1,seed:123,lightPower:1,ruleset:2,configRevision:1,levelConfig:{moves:26},inventory:profile.inventory};}
  else if(url.pathname.endsWith('/ak_community')){const d=p.p_data||{};
   switch(p.p_op){
    case 'state':result={uid,isAdmin:true,clanId:clan?.id||null,config:{whatsappPhone:'',chatEnabled:true,clansEnabled:true}};break;
    case 'profile':profile.avatar=d.avatar;profile.bio=d.bio;result=profile;break;
    case 'clans':result=clan?[clan]:[];break;
    case 'friends':result=friends;break;
    case 'helpRequests':result=[{id:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',uid:bob,name:'صديق يحتاج قلب',avatar:1,helpers:[],recipientFull:false,createdAt:new Date().toISOString()}];break;
    case 'sendHelp':result={id:p.p_data.helpId,duplicate:false};break;
    case 'blocks':case 'joinRequests':case 'orders':case 'adminOrders':case 'adminCatalog':case 'adminTransactions':result=[];break;
    case 'players':case 'adminPlayers':result=[{uid:bob,playerId:1000002,name:'صديق جديد',avatar:1,stars:0,coins:2000,gems:50}];break;
    case 'createClan':clan={id:clanId,...d,leader:uid,members:1,score:0};profile.clanId=clanId;profile.clanRole='leader';result={clanId};break;
    case 'members':result=[{uid,name:profile.name,role:'leader',stars:0}];break;
    case 'friendRequest':friends=[{uid:bob,name:'صديق جديد',playerId:1000002,sender:uid,receiver:bob,status:'pending'}];break;
    case 'adminState':result={config:{chatEnabled:true,clansEnabled:true,whatsappPhone:''},reports:[]};break;
    case 'packs':result=[{id:'g1000',gems:1000,cents:99}];break;
    case 'events':result={clanId:clan?.id,period:'2026-12',points:0,own:0,rows:[],claimed:[]};break;
    case 'messages':result=messages;break;
    case 'sendMessage':messages.push({id:1,uid,name:profile.name,text:d.text,createdAt:new Date().toISOString()});break;
    default:result={};
   }
  }else if(url.pathname.includes('/ak_purchase_receipts'))result=[{uid,request_id:'eeeeeeee-eeee-4eee-eeee-eeeeeeeeeeee',item_id:'chest:royal',currency:'gems',cost:60,rewards:{coins:3000,hammer:2},created_at:'2026-12-10T00:00:00Z'}];
  else if(url.pathname.includes('/ak_shop_catalog'))result=[{id:'tool:hammer',currency:'coins',cost:300,rewards:{hammer:1},active:true}];
  else if(url.pathname.endsWith('/ak_shop_state'))result={uid,wallet:{coins:2000,gems:150,lives:5},inventory:profile.inventory};
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result),headers:{'Access-Control-Allow-Origin':'*'}});
 });
 await page.route('https://raw.githubusercontent.com/csmmalek/Arab-Kingdom/**',async route=>{const match=CARD_FILES.find(f=>route.request().url().endsWith('/'+f.path));assert.ok(match);await route.fulfill({status:200,contentType:'image/webp',body:fs.readFileSync(match.path),headers:{'Access-Control-Allow-Origin':'*'}});});
 await page.goto('http://localhost:8080/index.html');await page.waitForFunction(()=>document.querySelector('.home-profile strong')?.textContent==='لاعب التجربة');
 // Wallet snapshot must update behind an open dialog without losing UI/input identity.
 await page.evaluate(async()=>{const {el,modal}=await import('/js/ui/dom.js');window.__walletLobby=document.querySelector('.screen.lobby');window.__walletDialog=modal('wallet regression',el('input',{id:'wallet-draft',value:'keep my draft'}));});
 profile.gems=1150;await page.evaluate(async()=>{await(await import('/js/cloud/client.js')).refreshProfile();});
 assert.equal(await page.locator('.topbar #gems').textContent(),'1,150');
 assert.equal(await page.locator('#wallet-draft').inputValue(),'keep my draft');
 assert.ok(await page.evaluate(()=>window.__walletLobby===document.querySelector('.screen.lobby')&&window.__walletDialog.root.isConnected));
 await page.evaluate(()=>window.__walletDialog.close());profile.gems=150;await page.evaluate(async()=>{await(await import('/js/cloud/client.js')).refreshProfile();});

 // Guest linkage is local-only and must retain source, survive reload, and not credit paid gems.
 await page.evaluate(async()=>{const {me}=await import('/js/ui/store.js'),{recordJourney,freshJournal}=await import('/js/core/journal.js'),{freshGarden,gardenWin}=await import('/js/core/garden.js');const owner=me().id;window.__guestSource=owner;localStorage.setItem(`arab-kingdom-journal-v1:${owner}`,JSON.stringify(recordJourney(freshJournal(),{id:'guest_browser_win',level:3,won:true,stars:3,movesLeft:4,local:true})));localStorage.setItem(`arab-kingdom-garden-v1:${owner}`,JSON.stringify(gardenWin(freshGarden(),3)));});
 await page.locator('.home-profile').click();await page.locator('[data-link-guest]').click();await page.getByRole('button',{name:'تأكيد الربط',exact:true}).click();await page.getByText('رحلة الضيف مرتبطة على هذا الجهاز.',{exact:false}).waitFor();
 const linked=await page.evaluate(async()=>{const {me}=await import('/js/ui/store.js'),{loadJournal}=await import('/js/ui/journal.js'),{loadLocalGarden}=await import('/js/ui/garden.js');return {wins:loadJournal().levels[3].wins,garden:loadLocalGarden().wonLevels,paid:me().gems,guest:!!localStorage.getItem(`arab-kingdom-journal-v1:${me().id}`)};});assert.equal(linked.wins,1);assert.deepEqual(linked.garden,[3]);assert.equal(linked.paid,150);assert.equal(linked.guest,true);
 await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();});await page.reload();await page.waitForFunction(()=>document.querySelector('.home-profile strong')?.textContent==='لاعب التجربة');assert.equal(await page.evaluate(async()=>(await import('/js/ui/journal.js')).loadJournal().levels[3].wins),1);
 await page.evaluate(async()=>{(await import('/js/ui/resources.js')).openResources();});
 await page.getByRole('button',{name:'تنزيل / استكمال',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.dialog progress')?.value===72);
 await page.locator('.overlay .close').click();
 await page.locator('.home-profile').click();await page.getByRole('button',{name:'حفظ الصورة والنبذة',exact:true}).waitFor();await page.getByLabel('نبذة عني').fill('اختبار الملف');await page.getByLabel('نبذة عني').evaluate(n=>{window.__savingBio=n;});await page.getByRole('button',{name:'حفظ الصورة والنبذة',exact:true}).click();await page.waitForFunction(()=>document.querySelector('textarea')?.value==='اختبار الملف'&&document.querySelector('textarea')!==window.__savingBio);
 // Incoming notification invalidates only inbox state; no lobby/modal/draft remount or paid credit.
 await page.getByLabel('نبذة عني').fill('مسودة محفوظة أثناء الإشعار');await page.evaluate(()=>{window.__inboxLobby=document.querySelector('.screen.lobby');});notifications.push({id:'ffffffff-ffff-4fff-8fff-ffffffffffff',uid,title:'إشعار اختبار',body:'<img src=x onerror=alert(1)> نص فقط',createdAt:new Date().toISOString(),readAt:null});await page.evaluate(()=>document.dispatchEvent(new Event('social:refresh')));await page.waitForFunction(()=>document.querySelector('.inbox-count')?.textContent==='1'&&!document.querySelector('.inbox-count')?.hidden);assert.equal(await page.getByLabel('نبذة عني').inputValue(),'مسودة محفوظة أثناء الإشعار');assert.ok(await page.evaluate(()=>window.__inboxLobby===document.querySelector('.screen.lobby')));
 await page.getByRole('button',{name:'الإشعارات',exact:true}).click();await page.getByText('إشعار اختبار',{exact:true}).waitFor();assert.equal(await page.locator('.inbox-text img').count(),0);assert.equal(await page.locator('.inbox-text').textContent(),'<img src=x onerror=alert(1)> نص فقط');await page.getByRole('button',{name:'تحديد كمقروء',exact:true}).click();await page.getByText('غير مقروء: 0',{exact:true}).waitFor();await page.waitForFunction(()=>document.querySelector('.inbox-count')?.hidden);assert.equal(await page.evaluate(async()=>(await import('/js/ui/store.js')).me().gems),150);
 await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();(await import('/js/ui/collection.js')).openCollection();});await page.getByRole('button',{name:'الحزم',exact:true}).waitFor();await page.getByRole('button',{name:'الحزم',exact:true}).click();await page.getByRole('button',{name:'1 🎴 · 20 💎',exact:true}).click();await page.getByRole('button',{name:'تأكيد',exact:true}).last().click();await page.locator('.opening-overlay').waitFor();await page.waitForFunction(()=>!document.querySelector('.opening-primary')?.disabled);await page.locator('.opening-primary').click();if(await page.getByRole('button',{name:'تخطي الحركة',exact:true}).isVisible())await page.getByRole('button',{name:'تخطي الحركة',exact:true}).click();await page.locator('.opening-rewards:visible').waitFor();assert.equal(s.wallet.gems,130);
 const mutationsBeforeReplay=calls.filter(c=>c.path.endsWith('/ak_purchase')||c.path.endsWith('/ak_collection')).length;
 await page.evaluate(async uid=>{(await import('/js/ui/dom.js')).closeAll();(await import('/src/rewards/PurchaseHistory.js')).openPurchaseHistory(uid);},uid);
 await page.getByRole('button',{name:'إعادة عرض المكافأة',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.opening-primary')?.disabled);await page.getByRole('button',{name:'تخطي الحركة',exact:true}).click();await page.locator('.opening-rewards:visible').waitFor();assert.match(await page.locator('.opening-rewards').innerText(),/3,?000/);assert.equal(calls.filter(c=>c.path.endsWith('/ak_purchase')||c.path.endsWith('/ak_collection')).length,mutationsBeforeReplay,'history replay must not call a purchase/grant RPC');
 await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();(await import('/js/ui/screens.js')).go('clans');});await page.getByRole('button',{name:'إنشاء تحالف',exact:true}).waitFor();await page.getByRole('button',{name:'إنشاء تحالف',exact:true}).click();await page.getByLabel('اسم التحالف').fill('تحالف التجربة');await page.getByRole('button',{name:'حفظ',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.community-panel')?.textContent.includes('تحالف التجربة'));
 await page.evaluate(async()=>{(await import('/js/ui/screens.js')).go('chat');});await page.locator('.heart-request').waitFor();
 await page.locator('.chat-input').fill('مسودة لا تختفي');await page.getByRole('button',{name:'إرسال قلب',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('.heart-request button')?.disabled);assert.equal(await page.locator('.chat-input').inputValue(),'مسودة لا تختفي');assert.equal(calls.filter(c=>c.data.p_op==='sendHelp').length,1);
 await page.evaluate(async()=>{(await import('/js/ui/screens.js')).go('clans');});
 await page.getByRole('button',{name:'الأصدقاء',exact:true}).click();await page.getByRole('button',{name:/إضافة صديق ·/}).click();await page.getByRole('button',{name:'إضافة صديق',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.community-panel')?.textContent.includes('بانتظار القبول'));
 await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();(await import('/js/ui/admin.js')).openAdmin();});await page.getByRole('button',{name:'حفظ إعدادات السيرفر',exact:true}).waitFor();
 for(const [width,height] of [[390,844],[320,568]]){await page.setViewportSize({width,height});const fit=await page.locator('.dialog-body').last().evaluate(n=>{const r=n.getBoundingClientRect();n.scrollTop=10000;return r.bottom<=innerHeight&&r.top>=0&&n.scrollWidth<=n.clientWidth&&!n.textContent.includes('null');});assert.ok(fit,'admin mobile scroll bounds');}
 await page.getByRole('button',{name:'الصلاحيات والقلوب وحالة الخدمة',exact:true}).click();await page.getByLabel('بحث اللاعب',{exact:true}).waitFor();
 await page.getByLabel('بحث اللاعب',{exact:true}).fill('1000002');await page.locator('.overlay').last().getByRole('button',{name:'بحث',exact:true}).click();await page.getByRole('button',{name:'تعديل القلوب',exact:true}).click();await page.getByLabel('سبب العملية',{exact:true}).fill('تعويض موثق للاختبار');await page.getByRole('button',{name:'تأكيد العملية وتسجيلها',exact:true}).click();await page.getByText('تم التأكيد وحُفظت العملية في سجل الخادم.',{exact:true}).waitFor();
 const staffRequests=calls.filter(c=>c.path.endsWith('/ak_admin_console')&&c.data.p_op==='adjustLives');assert.equal(staffRequests.length,1);assert.equal(staffRequests[0].data.p_data.targetUid,bob);assert.equal(staffRequests[0].data.p_data.delta,1);assert.ok(staffRequests[0].data.p_data.id);assert.equal(await page.evaluate(uid=>localStorage.getItem(`arab-kingdom-staff-intent-v1:${uid}`),uid),null);
 await page.locator('.overlay').last().locator('.close').click();await page.getByRole('button',{name:'تعديل القلوب',exact:true}).click();await page.getByLabel('سبب العملية',{exact:true}).fill('اختبار إعادة تأكيد آمنة');staffFailOnce=true;await page.getByRole('button',{name:'تأكيد العملية وتسجيلها',exact:true}).click();await page.getByText('تعذر تأكيد العملية؛ لم يُعلن نجاحها. يمكنك إعادة المحاولة.',{exact:true}).waitFor();
 const pendingStaff=await page.evaluate(uid=>JSON.parse(localStorage.getItem(`arab-kingdom-staff-intent-v1:${uid}`)),uid);assert.ok(pendingStaff.payload.id);await page.getByRole('button',{name:'تأكيد العملية وتسجيلها',exact:true}).click();await page.getByText('تم التأكيد وحُفظت العملية في سجل الخادم.',{exact:true}).waitFor();const retriedStaff=calls.filter(c=>c.path.endsWith('/ak_admin_console')&&c.data.p_op==='adjustLives').slice(-2);assert.equal(retriedStaff[0].data.p_data.id,retriedStaff[1].data.p_data.id);
 await page.locator('.overlay').last().locator('.close').click();await page.getByRole('button',{name:'إرسال إشعار',exact:true}).click();await page.getByLabel('عنوان الإشعار',{exact:true}).fill('رسالة الإدارة');await page.getByLabel('نص الإشعار',{exact:true}).fill('نص للإشعار دون مكافأة');await page.getByLabel('سبب الإشعار',{exact:true}).fill('اختبار دعم موثق');await page.getByRole('button',{name:'تأكيد إرسال الإشعار',exact:true}).click();await page.getByText('تم التأكيد وحُفظت العملية في سجل الخادم.',{exact:true}).waitFor();const sentNotice=calls.filter(c=>c.path.endsWith('/ak_admin_console')&&c.data.p_op==='sendNotification');assert.equal(sentNotice.length,1);assert.equal(sentNotice[0].data.p_data.targetUid,bob);assert.equal(sentNotice[0].data.p_data.title,'رسالة الإدارة');
 await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();(await import('/js/ui/staff-console.js')).openStaffConsole();});await page.getByRole('button',{name:'إدارة الأحداث والمكافآت القادمة',exact:true}).click();await page.getByLabel('النقاط المطلوبة 1',{exact:true}).fill('250');await page.getByLabel('سبب تعديل الحدث',{exact:true}).fill('اختبار قواعد الأسبوع القادم');await page.getByRole('button',{name:'نشر قواعد الفترة القادمة',exact:true}).click();assert.equal(calls.filter(c=>c.path.endsWith('/ak_event_admin')&&c.data.p_op==='save').length,0);await page.getByRole('button',{name:'تأكيد النشر',exact:true}).click();await page.getByText('حُفظت قواعد الفترة القادمة وسُجلت العملية.',{exact:true}).waitFor();const savedEvent=calls.find(c=>c.path.endsWith('/ak_event_admin')&&c.data.p_op==='save');assert.equal(savedEvent.data.p_data.thresholds[0],250);assert.equal(savedEvent.data.p_data.period,'W2026-51');assert.equal(await page.evaluate(uid=>localStorage.getItem(`arab-kingdom-event-admin-intent-v1:${uid}`),uid),null);
 await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();(await import('/js/ui/staff-console.js')).openStaffConsole();});await page.getByRole('button',{name:'ضبط حركات المراحل السحابية',exact:true}).click();await page.getByLabel('حركات المرحلة السحابية',{exact:true}).fill('28');await page.getByLabel('سبب ضبط المرحلة',{exact:true}).fill('اختبار عدد الحركات');await page.getByRole('button',{name:'نشر ضبط الحركات',exact:true}).click();assert.equal(calls.filter(c=>c.path.endsWith('/ak_level_admin')&&c.data.p_op==='save').length,0);await page.getByRole('button',{name:'تأكيد ضبط المرحلة',exact:true}).click();await page.getByText('حُفظ ضبط المرحلة للجولات الجديدة.',{exact:true}).waitFor();const tuned=calls.find(c=>c.path.endsWith('/ak_level_admin')&&c.data.p_op==='save');assert.equal(tuned.data.p_data.moves,28);assert.equal(tuned.data.p_data.revision,1);
 staffRole='support';await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();(await import('/js/ui/staff-console.js')).openStaffConsole();});await page.getByLabel('بحث اللاعب',{exact:true}).waitFor();await page.locator('.overlay').last().getByRole('button',{name:'بحث',exact:true}).click();await page.getByText('صديق جديد · 1000002',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'تعديل القلوب',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'إدارة الصلاحية',exact:true}).count(),0);staffRole='owner';
 await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();(await import('/js/ui/screens.js')).go('home');(await import('/js/ui/screens.js')).play(1);});await page.locator('[data-start-round]').click();await page.waitForSelector('.screen.game');assert.match(await page.locator('.level-tag').textContent(),/سحابية/);assert.equal(await page.evaluate(async()=>(await import('/js/ui/game-view.js')).current.game.level.moves),26);assert.equal(calls.filter(c=>c.path.endsWith('/ak_begin_configured_round')).length,1);
 // Transport contract only: an acknowledged settlement remains successful even
 // when its follow-up profile fetch fails. This is not a live verifier test.
 failProfile=true;
 const receipt=await page.evaluate(async({uid})=>{
  const {Game}=await import('/js/core/engine.js'),{generateLevel}=await import('/js/core/levels.js'),{recordReplay}=await import('/js/core/replay.js');
  const g=new Game(generateLevel(1),123),r=recordReplay(g,{level:1,seed:123});let limit=100;
  while(g.status==='playing'&&limit--){let done=false;for(let a=0;a<64&&!done;a++)for(const b of [a,a+1,a+8])if(b<64&&(a===b||b!==a+1||Math.floor(a/8)===Math.floor(b/8))&&g.validSwap(a,b)){g.swap(a,b);done=true;break;}g.frames=[];}
  const response=await (await import('/js/cloud/rounds.js')).submitRound({uid,id:'dddddddd-dddd-4ddd-dddd-dddddddddddd',level:1},r.export());
  return {response,queue:(await import('/js/cloud/outbox.js')).outbox.read(uid).at(-1).status};
 },{uid});assert.equal(receipt.queue,'confirmed');assert.equal(receipt.response.uid,uid);assert.equal(settlements,1);
 failProfile=false;await page.evaluate(async()=>{await (await import('/js/cloud/client.js')).refreshProfile();});
 assert.equal(await page.evaluate(async()=>(await import('/js/ui/store.js')).me().coins),2090);
 await page.context().setOffline(true);
 await page.evaluate(async()=>{await (await import('/js/cloud/client.js')).refreshProfile().catch(()=>{});});
 assert.equal(await page.evaluate(async()=>(await import('/js/cloud/client.js')).getCloudState().profile.uid),uid);
 await page.context().setOffline(false);await page.evaluate(async()=>{await (await import('/js/cloud/client.js')).refreshProfile();});
 adminOrdersFail=true;
 await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();(await import('/js/ui/admin.js')).openAdmin();});
 await page.getByRole('button',{name:'إعادة تحميل هذا القسم',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'حفظ إعدادات السيرفر',exact:true}).count(),1);
 assert.equal(await page.getByRole('button',{name:'بحث',exact:true}).count(),1);
 const stateCalls=calls.filter(c=>c.data.p_op==='adminState').length;
 adminOrdersFail=false;await page.getByRole('button',{name:'إعادة تحميل هذا القسم',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('.admin-section [role=alert]'));
 assert.equal(calls.filter(c=>c.data.p_op==='adminState').length,stateCalls,'section retry must not reload the entire admin page');
 adminDenied=true;requestFails=true;
 await page.evaluate(async()=>{(await import('/js/ui/dom.js')).closeAll();(await import('/js/ui/admin.js')).openAdmin();});
 await page.getByRole('button',{name:'طلب صلاحية المطور لهذا الحساب',exact:true}).waitFor();
 assert.match(await page.locator('.dialog-body').last().innerText(),/غير معتمد/);
 await page.getByRole('button',{name:'طلب صلاحية المطور لهذا الحساب',exact:true}).click();
 await page.waitForFunction(()=>[...document.querySelectorAll('[role=alert]')].some(n=>n.textContent.includes('تعذر إكمال')));
 requestFails=false;await page.getByRole('button',{name:'طلب صلاحية المطور لهذا الحساب',exact:true}).click();
 await page.waitForFunction(()=>[...document.querySelectorAll('[role=status]')].some(n=>n.textContent.includes('طلبك مسجّل')));
 assert.equal(await page.getByRole('button',{name:'طلب صلاحية المطور لهذا الحساب',exact:true}).isDisabled(),true);
 await page.evaluate(async()=>(await import('/js/ui/dom.js')).closeAll());
 await page.evaluate(async()=>{(await import('/js/ui/screens.js')).go('home');(await import('/js/ui/inbox.js')).openInbox();const c=await (await import('/js/supabase/client.js')).getSupabase();await c.auth.signOut({scope:'local'});});
 await page.waitForFunction(async()=>!(await import('/js/cloud/client.js')).getCloudState().user);
 assert.equal(await page.evaluate(async()=>(await import('/js/ui/store.js')).me().uid||''),'');
 assert.equal(await page.locator('.inbox-list').count(),0,'account switch must close the old inbox');
 assert.deepEqual(legacy,[]);assert.deepEqual(errors,[]);console.log('PASS Supabase-only runtime, complete profile form, 72-art gate, paid pack confirmation, create-alliance, add-friend, admin GUI, partial-section failure/retry and denied/request-failure/retry/pending states, idempotent round-start, settlement-ACK/profile-outage, offline recovery and signout isolation; mocked transport, database security checked separately');
}finally{await browser.close();}
