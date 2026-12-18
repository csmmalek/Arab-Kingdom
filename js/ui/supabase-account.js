import {openInbox} from './inbox.js';
import {guestLinkStatus,linkGuestProgress} from '../core/guest-link.js';
import {getCloudState} from '../cloud/client.js';
import {AUTH_REDIRECT} from './auth-callback.js';
import {community,refreshProfile} from '../cloud/client.js';
import {openCloudBackup} from './cloud-backup.js';
import {openCollection} from './collection.js';
import {identity} from '../supabase/identity.js';
import {commerceMessage} from '../supabase/commerce.js';
import {openSupabaseShop} from './supabase-shop.js';
import {getSupabase,initializeSupabaseProfile,supabaseMessage} from '../supabase/client.js';
import {el,img,btn,modal} from './dom.js';
import {db,me} from './store.js';
export function openSupabaseAccount(){
 const en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar,body=el('div',{class:'supabase-account'});
 const m=modal(txt('الملف الشخصي','Player profile'),body);let busy=false,closed=false,epoch=0;
 const notice=()=>el('p',{class:'note'},txt('حساب Supabase · ملفك والأصدقاء والتحالف والدردشة والمشتريات. اللعب الأساسي متاح دون إنترنت، ويمكنك حفظ نسخة من الرحلة واستعادتها من حسابك.','Supabase account · profile, friends, alliance, chat and purchases. Core gameplay works offline; save and restore your journey through your account.'));
 const errorBox=()=>el('p',{class:'note',role:'status','aria-live':'polite'});
 const field=(label,type='text')=>el('input',{class:'field',type,placeholder:label,'aria-label':label,dir:type==='email'||type==='password'?'ltr':undefined,autocomplete:type==='password'?'current-password':type==='email'?'email':'nickname'});
 async function action(fn,status){
  if(busy||closed||!m.root.isConnected)return;busy=true;
  const controls=[...body.querySelectorAll('button:not(:disabled)')];controls.forEach(b=>b.disabled=true);
  try{await fn();}catch(error){if(!closed&&status.isConnected)status.textContent=error.identityText||supabaseMessage(error,en);}
  finally{busy=false;if(!closed)controls.forEach(b=>{if(b.isConnected)b.disabled=false;});}
 }
 function login(){
  const email=field(txt('البريد الإلكتروني','Email'),'email'),password=field(txt('كلمة المرور','Password'),'password'),name=field(txt('اسم اللاعب للحساب الجديد','Player name for new account')),status=errorBox();
  email.required=true;password.required=true;password.minLength=8;name.maxLength=24;
  const submit=async signup=>{
   if(!email.reportValidity()||!password.reportValidity())return;
   await action(async()=>{
    const c=await getSupabase();
    const credentials={email:email.value.trim(),password:password.value};
    const {data,error}=signup?await c.auth.signUp({...credentials,options:{emailRedirectTo:AUTH_REDIRECT,data:{name:name.value.replace(/[<>\p{Cc}]/gu,'').trim().slice(0,24)||'Player'}}}):await c.auth.signInWithPassword(credentials);
    password.value='';if(error)throw error;
    if(data.session){await refreshProfile();await draw();}else status.textContent=txt('تحقق من بريدك لإكمال التسجيل، ثم سجّل الدخول.','Check your email to complete signup, then sign in.');
   },status);
  };
  body.replaceChildren(notice(),el('p',{},txt('يمكنك إغلاق هذه النافذة ومواصلة اللعب كضيف. إنشاء الحساب اختياري لحفظ رحلتك ومزامنتها.','You can close this window and keep playing as a guest. An account is optional for journey backup and synchronization.')),name,email,password,btn(txt('تسجيل الدخول','Sign in'),()=>submit(false),'gold'),btn(txt('إنشاء حساب جديد','Create account'),()=>submit(true),'blue'),btn(txt('نسيت كلمة المرور','Forgot password'),()=>action(async()=>{if(!email.reportValidity())return;const c=await getSupabase();const {error}=await c.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:AUTH_REDIRECT});if(error)throw error;status.textContent=txt('أُرسل رابط الاستعادة إلى بريدك إن كان مسجلاً؛ افتحه على الهاتف الذي ثبّت عليه اللعبة.','A recovery link has been sent if registered; open it on the phone where the game is installed.');},status),'blue small'),status);
 }
 async function draw(){
  const ticket=++epoch;
  const c=await getSupabase(),{data,error}=await c.auth.getSession();if(error)throw error;
  if(closed||ticket!==epoch||!m.root.isConnected)return;
  if(!data.session)return login();
  await initializeSupabaseProfile();
  const profile=await identity.profile(data.session.user.id);
  if(closed||ticket!==epoch||!m.root.isConnected)return;
  const name=field(txt('الاسم الجديد','New name')),status=errorBox();name.value=profile.name;name.maxLength=24;
  const pending=identity.pending(profile.uid);
  const runIdentity=async(action,value='')=>actionRequest(action,value);
  async function actionRequest(kind,value){
   await action(async()=>{try{await identity.run(profile.uid,kind,value);}catch(error){
    if(error.code==='P0001'&&error.message==='Rename card required')throw Object.assign(new Error('card'),{identityText:txt('تحتاج بطاقة تغيير الاسم.','A rename card is required.')});
    throw Object.assign(new Error('identity'),{identityText:commerceMessage(error,en)});
   }await refreshProfile();await draw();},status);
  }
  const rename=()=>{
   const value=name.value.replace(/[<>\p{Cc}]/gu,'').trim().slice(0,24);
   if(!value||value===profile.name)return;
   const confirm=modal(txt('استخدام بطاقة تغيير الاسم؟','Use a rename card?'),[
    el('p',{},`${profile.name} ← ${value}`),el('p',{class:'note'},txt('ستستهلك بطاقة واحدة.','One rename card will be consumed.')),
    btn(txt('تأكيد','Confirm'),()=>{confirm.close();runIdentity('rename',value);},'gold')]);
  };
  const purchaseCard=()=>{
   const confirm=modal(txt('شراء بطاقة تغيير الاسم','Buy rename card'),[
    el('p',{},txt('تأكيد خصم 100 جوهرة من حساب Supabase؟','Confirm spending 100 gems from the Supabase account?')),
    btn(txt('شراء · 100 💎','Buy · 100 💎'),()=>{confirm.close();runIdentity('buy_card');},'gold')]);
  };
  const stat=(label,value)=>el('div',{},el('b',{},String(value)),el('small',{},label));
  const avatar=img(`hud_elements/avatar${profile.avatar % 5}`,'profile-portrait','');
  const bio=el('textarea',{class:'field',rows:2,maxlength:160,'aria-label':txt('نبذة عني','About me')},profile.bio||'');
  let chosenAvatar=profile.avatar%5;
  const choices=el('div',{class:'profile-avatar-choices'},...Array.from({length:5},(_,i)=>btn(img(`hud_elements/avatar${i}`,'profile-choice',''),e=>{chosenAvatar=i;choices.querySelectorAll('button').forEach(b=>b.classList.toggle('selected',Number(b.dataset.avatar)===i));},i===chosenAvatar?'selected':'',{'data-avatar':i,'aria-label':`${txt('الصورة','Avatar')} ${i+1}`})));
  let guestLink=null;
  try{const source=me().id,link=guestLinkStatus(localStorage,source,profile.uid);
   if(link.available)guestLink=btn(txt('ربط تقدم الضيف بهذا الحساب','Link guest journey to this account'),()=>{
    const confirm=modal(txt('الاحتفاظ برحلة الضيف','Keep your guest journey'),[
     el('p',{},txt('سيُدمج تقدم المراحل والبناء والتحديات على هذا الجهاز دون حذف نسخة الضيف. رصيد الحساب المحلي الحالي له الأولوية ولا تُجمع الأرصدة. لا يتغير رصيدك المدفوع أو ترتيبك السحابي.','Merge local level, building and trial progress without deleting the guest copy. Existing account-local balances take priority; balances are not added. Paid balances and verified rankings do not change.')),
     btn(txt('تأكيد الربط','Confirm link'),()=>action(async()=>{try{linkGuestProgress({storage:localStorage,source,owner:profile.uid,getOwner:()=>getCloudState().user?.uid});confirm.close();guestLink.replaceWith(el('p',{role:'status'},txt('رحلة الضيف مرتبطة على هذا الجهاز. استخدم حفظ الرحلة لرفع نسخة إلى حسابك.','Guest journey linked on this device. Use journey backup to save a copy to your account.')));document.dispatchEvent(new Event('cloud:changed'));}catch(error){status.textContent=error.code==='ACCOUNT_CHANGED'?txt('تغير الحساب؛ أعد فتح الملف.','Account changed; reopen the profile.'):txt('تعذر حفظ الربط. نسخة الضيف وتقدم الحساب السابق محفوظان؛ أعد المحاولة.','Could not save the link. Guest and prior account progress are retained; retry.');confirm.close();}},status),'gold')]);
   },'gold',{'data-link-guest':'true'});
   else if(link.linked)guestLink=el('p',{role:'status'},txt('رحلة الضيف مرتبطة على هذا الجهاز. استخدم حفظ الرحلة لرفع نسخة إلى حسابك.','Guest journey linked on this device. Use journey backup to save a copy to your account.'));
  }catch{guestLink=el('p',{role:'alert'},txt('تعذرت قراءة تقدم الضيف؛ لم يتم تغييره.','Could not read guest progress; it has not been changed.'));}
  const password=field(txt('كلمة المرور الجديدة · 8 أحرف على الأقل','New password · at least 8 characters'),'password');password.minLength=8;
  body.replaceChildren(notice(),guestLink,el('div',{class:'player-profile-heading'},avatar,el('h3',{},profile.name),el('b',{dir:'ltr',class:'player-public-id'},`ID · ${profile.playerId}`)),
   el('p',{dir:'ltr',class:'note'},data.session.user.email||''),choices,bio,btn(txt('حفظ الصورة والنبذة','Save avatar and bio'),()=>action(async()=>{await community('profile',{avatar:chosenAvatar,bio:bio.value.trim()});await refreshProfile();await draw();},status),'blue'),
   el('div',{class:'journal-stats'},stat(txt('المستوى السحابي','Cloud level'),profile.level),stat(txt('نجوم','Stars'),profile.stars),stat(txt('حياة','Lives'),profile.lives),stat(txt('عملات','Coins'),profile.coins),stat(txt('جواهر','Gems'),profile.gems),stat(txt('بطاقات الاسم','Rename cards'),profile.renameCards)),
   el('p',{class:'note'},txt(`المخزون: 🔨 ${profile.inventory.hammer} · ➶ ${profile.inventory.arrow} · ◉ ${profile.inventory.cannon} · ⇄ ${profile.inventory.shuffle}`,`Inventory: 🔨 ${profile.inventory.hammer} · ➶ ${profile.inventory.arrow} · ◉ ${profile.inventory.cannon} · ⇄ ${profile.inventory.shuffle}`)),
   el('p',{class:'note'},txt('بطاقة مجانية واحدة عند المستوى السحابي 10. يمكنك حفظ الرحلة المحلية واستعادتها عبر نسخة الحساب دون تحويل الأرصدة المحلية إلى أرصدة مدفوعة.','One free rename card at cloud level 10. Save and restore your local journey through account backups without converting local balances into paid balances.')),
   pending?el('div',{class:'card'},el('p',{},txt('طلب بطاقة أو تغيير اسم ينتظر التأكيد؛ لا تبدأ طلبًا جديدًا.','A card/name request awaits confirmation; do not start a new one.')),btn(txt('تأكيد نفس الطلب مجددًا','Reconfirm same request'),()=>runIdentity(pending.action,pending.value),'gold')):el('div',{class:'profile-name-controls'},name,
    btn(txt('تغيير الاسم · بطاقة واحدة','Rename · one card'),rename,'gold',{'disabled':profile.renameCards<1}),
    btn(txt('شراء بطاقة · 100 💎','Buy card · 100 💎'),purchaseCard,'blue',{'disabled':profile.gems<100})),
   btn(txt('متجر الحساب','Account shop'),()=>{m.close();openSupabaseShop(profile.uid);},'gold',{'data-supabase-shop':'true'}),
   btn(txt('الإشعارات','Notifications'),openInbox,'blue'),
   btn(txt('ألبوم البطاقات','Card album'),()=>openCollection(),'gold'),btn(txt('حفظ / استعادة الرحلة','Save / restore journey'),openCloudBackup,'blue'),password,btn(txt('تغيير كلمة المرور','Change password'),()=>action(async()=>{if(password.value.length<8||!password.reportValidity())return;const {error}=await c.auth.updateUser({password:password.value});password.value='';if(error)throw error;status.textContent=txt('تم تغيير كلمة المرور','Password changed');},status),'blue small'),
   btn(txt('تحديث الملف','Refresh profile'),()=>action(draw,status),'blue small'),
   btn(txt('تسجيل الخروج','Sign out'),()=>action(async()=>{const {error}=await c.auth.signOut();if(error)throw error;await refreshProfile();await draw();},status),'blue'),status);

 }
 body.append(el('p',{},txt('جارٍ الاتصال…','Connecting…')));
 const initialize=()=>draw().catch(error=>{
  if(!closed&&m.root.isConnected)body.replaceChildren(notice(),el('p',{role:'alert'},supabaseMessage(error,en)),btn(txt('إعادة المحاولة','Retry'),initialize,'blue'),btn(txt('إزالة جلسة الحساب من الجهاز','Clear account session on this device'),async()=>{const c=await getSupabase();const {error}=await c.auth.signOut({scope:'local'});if(!error){await refreshProfile();initialize();}},'blue small'));
 });
 // Modal removal prevents delayed responses from touching another screen. No auth changes on close.
 const observer=new MutationObserver(()=>{if(!m.root.isConnected){closed=true;epoch++;observer.disconnect();}});
 observer.observe(m.root.parentNode,{childList:true});initialize();return m;
}
