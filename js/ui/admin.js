import {community,getCloudState} from '../cloud/client.js';
import {balanceAdjustment,balanceAdjustmentKey} from '../core/balance-adjustment.js';
import {el,btn,modal as openModal,replaceContent} from './dom.js';
import {createOwnedDialogs} from '../core/owned-dialogs.js';
import {db} from './store.js';
import {supabaseMessage} from '../supabase/client.js';
export function openAdmin(){
 const owner=getCloudState().user?.uid;if(!owner)return;const modal=createOwnedDialogs({owner,open:openModal,getOwner:()=>getCloudState().user?.uid});
 const en=db.settings.lang==='en',t=(ar,english)=>en?english:ar,body=el('div',{class:'settings'}),m=modal(t('إدارة المملكة السحابية','Cloud kingdom administration'),body);let busy=false;const current=()=>m.root.isConnected&&owner&&getCloudState().user?.uid===owner;
 const run=async(op,data)=>{if(busy||!current())return;busy=true;try{await community(op,data);if(!current())return;await draw();return true;}catch(e){if(current())body.prepend(el('p',{role:'alert'},supabaseMessage(e,en)));return false;}finally{busy=false;}};
 async function section(title,load){
  const box=el('section',{class:'admin-section','aria-label':title});body.append(box);let loading=false;
  const retry=async()=>{if(loading||!box.isConnected||!current())return;loading=true;replaceContent(box,el('p',{role:'status'},t('جارٍ التحميل…','Loading…')));
   try{await load(box);}catch(error){if(box.isConnected&&current())replaceContent(box,el('h3',{},title),el('p',{role:'alert'},supabaseMessage(error,en)),btn(t('إعادة تحميل هذا القسم','Retry this section'),retry,'blue small'));}finally{loading=false;}
  };await retry();
 }
 function confirmChange(title,summary,op,data){
  if(busy||!current())return;
  // Capture the displayed payload now; later edits must not change what was approved.
  const snapshot=JSON.parse(JSON.stringify(data)),status=el('p',{'aria-live':'polite'});
  const panel=modal(title,[el('p',{},summary),btn(t('تأكيد التغيير','Confirm change'),async e=>{
   if(busy||!current())return;const button=e.currentTarget;button.disabled=true;
   if(await run(op,snapshot))panel.close();else{status.setAttribute('role','alert');status.textContent=t('لم يتأكد نجاح التغيير. راجع الحالة الحالية قبل إعادة المحاولة.','Change is unconfirmed. Review the current state before retrying.');if(button.isConnected)button.disabled=false;}
  },'gold'),btn(t('إلغاء دون تغيير','Cancel without changes'),()=>panel.close(),'blue'),status]);
 }
 function saveConfig(phone,chat,clans){
  const number=phone.value.replace(/[\s+()-]/g,'');
  if(!/^[0-9]{0,18}$/.test(number)){body.prepend(el('p',{role:'alert'},t('رقم الدعم غير صالح؛ استخدم حتى 18 رقمًا فقط.','Invalid support number; use at most 18 digits.')));return;}
  const on=value=>value?t('مفعّل','Enabled'):t('معطّل','Disabled');
  confirmChange(t('تأكيد إعدادات الخدمة','Confirm service settings'),`${t('واتساب الدعم','Support WhatsApp')}: ${number||'—'} · ${t('الدردشة','Chat')}: ${on(chat.checked)} · ${t('التحالفات','Alliances')}: ${on(clans.checked)}`,'adminConfig',{whatsappPhone:number,chatEnabled:chat.checked,clansEnabled:clans.checked});
 }
 function saveProduct(product,cost,active){
  const value=cost.value.trim(),price=Number(value);
  if(!value||!Number.isInteger(price)||price<0||price>1000000){body.prepend(el('p',{role:'alert'},t('السعر يجب أن يكون عددًا صحيحًا من 0 إلى 1000000.','Price must be an integer from 0 to 1000000.')));return;}
  confirmChange(t('تأكيد تعديل منتج المتجر','Confirm shop product change'),`${productName(product)} · ${t('السعر','Price')}: ${product.cost} → ${price} ${product.currency||''} · ${active.checked?t('مفعّل','Enabled'):t('معطّل','Disabled')}`,'adminCatalogSave',{id:product.id,cost:price,active:active.checked});
 }
 const field=(label,node)=>el('label',{class:'gui-control'},el('span',{},label),node);
 async function draw(){if(!current())return;try{
  const state=await community('adminState');if(!current())return;
  const phone=el('input',{class:'field',type:'tel',value:state.config.whatsappPhone||'','aria-label':t('واتساب الدعم','Support WhatsApp')}),chat=el('input',{type:'checkbox',checked:state.config.chatEnabled}),clans=el('input',{type:'checkbox',checked:state.config.clansEnabled});
  replaceContent(body,btn(t('الصلاحيات والقلوب وحالة الخدمة','Staff, hearts and service status'),async()=>{(await import('./staff-console.js')).openStaffConsole();},'blue'),el('h3',{},t('الإعدادات العامة','Public settings')),field(t('واتساب الدعم','Support WhatsApp'),phone),field(t('الدردشة','Chat enabled'),chat),field(t('التحالفات','Alliances enabled'),clans),btn(t('حفظ إعدادات السيرفر','Save server settings'),()=>saveConfig(phone,chat,clans),'gold'),el('h3',{},t('بلاغات اللاعبين','Player reports')),
   ...state.reports.map(r=>el('article',{class:'community-card'},el('p',{},r.reason),el('small',{},r.status),el('div',{class:'social-actions'},btn(t('تم الحل','Resolve'),()=>run('adminReport',{id:r.id,status:'resolved'}),'gold small'),btn(t('تجاهل البلاغ','Dismiss'),()=>run('adminReport',{id:r.id,status:'dismissed'}),'blue small')))));
  body.append(el('h3',{},t('إدارة اللاعبين','Player management')));
  const search=el('input',{class:'field',placeholder:t('اسم اللاعب أو رقمه','Player name or ID'),'aria-label':t('البحث عن لاعب','Player search')}),list=el('div');body.append(search,btn(t('بحث','Search'),async()=>{try{const players=await community('adminPlayers',{search:search.value.trim()});if(!current()||!list.isConnected)return;replaceContent(list,...players.map(p=>el('article',{class:'community-card'},el('b',{},`${p.name} · ${p.playerId}`),el('p',{},`💎 ${p.gems} · 🪙 ${p.coins} · ★ ${p.stars}`),btn(t('تعديل الرصيد','Adjust balance'),()=>adjust(p),'gold small'),btn(p.banned?t('إلغاء الحظر','Unban'):t('حظر اللاعب','Ban player'),()=>{const confirm=modal(t('تأكيد تغيير حالة اللاعب؟','Confirm player status change?'),[btn(t('تأكيد','Confirm'),()=>{confirm.close();run('adminBan',{targetUid:p.uid,banned:!p.banned});},'gold')]);},'blue small'))));}catch(e){if(current()&&list.isConnected)list.textContent=supabaseMessage(e,en);}},'blue'),list);
  await section(t('أسعار متجر الحساب','Account shop pricing'),async sectionBox=>{
  const catalog=await community('adminCatalog');if(!sectionBox.isConnected||!current())return;sectionBox.replaceChildren();
  const catalogBox=el('details',{class:'gui-section'},el('summary',{},t('أسعار متجر الحساب وتفعيل المنتجات','Account shop pricing and products')));sectionBox.append(catalogBox);
  for(const product of catalog){const cost=el('input',{type:'number',class:'field',min:0,max:1000000,value:product.cost,'aria-label':t('السعر','Price')}),active=el('input',{type:'checkbox',checked:product.active,'aria-label':t('مفعّل','Enabled')});catalogBox.append(el('article',{class:'community-card'},el('b',{},productName(product)),field(t('السعر','Price'),cost),field(t('مفعّل','Enabled'),active),btn(t('حفظ','Save'),()=>saveProduct(product,cost,active),'blue small')));}
  });
  await section(t('سجل العمليات الإدارية','Administrative audit log'),async sectionBox=>{
   const rows=await community('adminTransactions');if(!sectionBox.isConnected||!current())return;
   sectionBox.replaceChildren(el('h3',{},t('سجل العمليات الإدارية','Administrative audit log')),el('p',{},t('آخر 50 عملية مسجلة على الخادم. السجل للقراءة فقط.','Latest 50 server-recorded operations. Read only.')),...rows.map(row=>el('article',{class:'community-card'},el('strong',{},row.operation),el('time',{},row.created_at||''),el('small',{dir:'ltr'},`${row.actor} → ${row.target||'—'}`),el('pre',{},JSON.stringify(row.data,null,2)))));
  });
  await section(t('طلبات شحن الجواهر','Gem top-up orders'),async sectionBox=>{
  const orders=await community('adminOrders');if(!sectionBox.isConnected||!current())return;sectionBox.replaceChildren();
  sectionBox.append(el('h3',{},t('طلبات شحن الجواهر','Gem top-up orders')),...orders.map(o=>el('article',{class:'community-card'},el('b',{},`${o.name} · ${o.gems} 💎 · $${(o.cents/100).toFixed(2)}`),el('p',{dir:'ltr'},o.phone),el('small',{},o.status),o.status==='pending'?el('div',{class:'social-actions'},btn(t('اعتماد بعد التحقق من الدفع','Approve after verifying payment'),()=>{const c=modal(t('هل تحققت فعليًا من وصول الدفع؟','Have you verified actual payment receipt?'),[btn(t('نعم، اعتماد وإضافة الرصيد','Yes, approve and credit'),()=>{c.close();run('reviewOrder',{id:o.id,decision:'approved'});},'gold')]);},'gold small'),btn(t('رفض','Reject'),()=>confirmChange(t('تأكيد رفض طلب الشحن','Confirm top-up rejection'),`${o.name} · ${o.gems} 💎 · ${o.id}`,'reviewOrder',{id:o.id,decision:'rejected'}),'blue small')):null)));
  });
 }catch(e){
  if(!current())return;const denied=e?.code==='42501'&&/admin required/i.test(e?.message||'');
  replaceContent(body,el('p',{role:'alert'},denied?t('هذا الحساب غير معتمد كمطوّر بعد. الاعتماد يُحفظ على السيرفر ويفتح الإدارة تلقائيًا بعد الموافقة.','This account is not an approved developer yet. Approval is stored on the server and unlocks administration automatically.'):supabaseMessage(e,en)),btn(t('إعادة المحاولة','Retry'),draw,'blue'));
  if(denied){body.append(btn(t('دخول فريق الإدارة المفوض','Delegated staff access'),async()=>{(await import('./staff-console.js')).openStaffConsole();},'blue'));let requesting=false;const status=el('p',{'aria-live':'polite'}),request=btn(t('طلب صلاحية المطور لهذا الحساب','Request developer access for this account'),async()=>{
   if(requesting||!current())return;requesting=true;request.disabled=true;
   try{await community('requestAdmin');if(!current())return;status.setAttribute('role','status');status.textContent=t('طلبك مسجّل وينتظر الاعتماد. أرسل رقم اللاعب لمالك المشروع لتحديد حسابك؛ لا تُمنح الصلاحية لبقية اللاعبين تلقائيًا.','Your request is registered and awaits approval. Share your player ID with the project owner to identify your account; other players are not granted access automatically.');}
   catch(error){if(current()){status.setAttribute('role','alert');status.textContent=supabaseMessage(error,en);request.disabled=false;}}
   finally{requesting=false;}
  },'gold');body.append(request,status);}
 }}
 function productName(p){const [kind,id]=p.id.split(':');return ({hammer:t('المطرقة','Hammer'),arrow:t('السهم','Arrow'),cannon:t('المدفع','Cannon'),shuffle:t('الخلط','Shuffle'),snow:t('صندوق الثلج','Snow chest'),royal:t('صندوق ملكي','Royal chest'),treasure:t('خزنة القصر','Palace vault')})[id]||(kind==='coin'?`${id.slice(1)} 🪙`:t('منتج متجر','Shop product'));}
 function adjust(player){
  if(!current())return;
  const key=balanceAdjustmentKey(owner),legacyKey='arab-kingdom-admin-adjust-v1';let pending;
  try{
   // Legacy commands have no actor binding: never replay them under this account.
   if(localStorage.getItem(legacyKey))throw Error('LEGACY_ADJUSTMENT');
   const raw=localStorage.getItem(key);if(raw)pending=balanceAdjustment(JSON.parse(raw));
  }catch{body.prepend(el('p',{role:'alert'},t('يوجد طلب رصيد محفوظ غير قابل للتحقق. لا يمكن إرساله تلقائيًا؛ راجع سجل الإدارة أولًا.','An unverifiable saved balance request exists. It cannot be replayed automatically; review the audit log first.')));return;}
  if(pending&&pending.targetUid!==player.uid){body.prepend(el('p',{role:'alert'},t('أكمل تعديل اللاعب السابق أولًا.','Complete the previous player adjustment first.')));return;}
  const coins=el('input',{class:'field',type:'number',step:1,min:-1000000,max:1000000,value:pending?.coins??0}),gems=el('input',{class:'field',type:'number',step:1,min:-1000000,max:1000000,value:pending?.gems??0}),reason=el('select',{class:'field'},el('option',{value:'development'},t('اختبار تطوير','Development test')),el('option',{value:'compensation'},t('تعويض موثّق','Verified compensation')),el('option',{value:'event reward'},t('مكافأة فعالية','Event reward'))),status=el('p',{'aria-live':'polite'});
  if(pending)reason.value=pending.reason;
  const freeze=()=>{coins.disabled=gems.disabled=reason.disabled=!!pending;};freeze();
  const panel=modal(`${t('تعديل رصيد','Adjust balance')} · ${player.name} · ${player.playerId}`,[field(t('تغيير العملات (+ / −)','Coin change (+ / −)'),coins),field(t('تغيير الجواهر (+ / −)','Gem change (+ / −)'),gems),field(t('السبب','Reason'),reason),el('p',{},t('عند انقطاع الاتصال تُعاد نفس العملية المحفوظة، ولا يُنشأ تعديل جديد.','After a connection failure, retry the saved operation, not a new adjustment.')),btn(t('تأكيد وحفظ في سجل الإدارة','Confirm and audit adjustment'),async e=>{
   if(busy||!current())return;const button=e.currentTarget;button.disabled=true;
   try{
    const payload=pending||balanceAdjustment({id:crypto.randomUUID(),targetUid:player.uid,coins:coins.value,gems:gems.value,reason:reason.value});
    localStorage.setItem(key,JSON.stringify(payload));pending=payload;freeze();
    if(await run('adminAdjust',payload)){localStorage.removeItem(key);panel.close();}
    else status.textContent=t('لم يتأكد النجاح. احتُفظ بنفس الطلب لإعادة المحاولة.','Success is unconfirmed. The same request is retained for retry.');
   }catch(error){status.setAttribute('role','alert');status.textContent=error.message==='INVALID_ADJUSTMENT'?t('أدخل تغييرًا صحيحًا غير صفري بأعداد صحيحة ضمن ±1000000.','Enter nonzero integer changes within ±1000000.'):t('تعذر حفظ الطلب بأمان؛ لم يُعلن نجاح العملية.','Could not safely save the request; no success is assumed.');}
   finally{if(button.isConnected)button.disabled=false;}
  },'gold'),status]);
 }

 draw();return m;
}
