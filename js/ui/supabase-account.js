import {identity} from '../supabase/identity.js';
import {commerceMessage} from '../supabase/commerce.js';
import {openSupabaseShop} from './supabase-shop.js';
import {getSupabase,initializeSupabaseProfile,supabaseMessage} from '../supabase/client.js';
import {el,img,btn,modal} from './dom.js';
import {db} from './store.js';
export function openSupabaseAccount(){
 const en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar,body=el('div',{class:'supabase-account'});
 const m=modal(txt('الملف الشخصي · الحساب الجديد','Player profile · new account'),body);let busy=false,closed=false,epoch=0;
 const notice=()=>el('p',{class:'note'},txt('Supabase · ربط الحسابات قيد النقل. هذا الحساب مستقل عن Firebase القديم. متجر العملة والعجلة متاحان على Supabase؛ الدردشة ورفع التقدم لم تُنقل بعد، ولا توجد مزامنة تلقائية حاليًا.','Supabase · account migration in progress. Separate from old Firebase accounts. The currency shop and wheel run on Supabase; chat and progress upload are not migrated. No automatic synchronization yet.'));
 const errorBox=()=>el('p',{class:'note',role:'status','aria-live':'polite'});
 const field=(label,type='text')=>el('input',{class:'field',type,placeholder:label,'aria-label':label,dir:type==='email'||type==='password'?'ltr':undefined,autocomplete:type==='password'?'current-password':type==='email'?'email':'nickname'});
 async function action(fn,status){
  if(busy||closed||!m.root.isConnected)return;busy=true;
  body.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{await fn();}catch(error){if(!closed&&status.isConnected)status.textContent=error.identityText||supabaseMessage(error,en);}
  finally{busy=false;if(!closed)body.querySelectorAll('button').forEach(b=>b.disabled=false);}
 }
 function login(){
  const email=field(txt('البريد الإلكتروني','Email'),'email'),password=field(txt('كلمة المرور','Password'),'password'),name=field(txt('اسم اللاعب للحساب الجديد','Player name for new account')),status=errorBox();
  email.required=true;password.required=true;password.minLength=8;name.maxLength=24;
  const submit=async signup=>{
   if(!email.reportValidity()||!password.reportValidity())return;
   await action(async()=>{
    const c=await getSupabase();
    const credentials={email:email.value.trim(),password:password.value};
    const {data,error}=signup?await c.auth.signUp({...credentials,options:{data:{name:name.value.replace(/[<>\p{Cc}]/gu,'').trim().slice(0,24)||'Player'}}}):await c.auth.signInWithPassword(credentials);
    password.value='';if(error)throw error;
    if(data.session)await draw();else status.textContent=txt('تحقق من بريدك لإكمال التسجيل، ثم سجّل الدخول.','Check your email to complete signup, then sign in.');
   },status);
  };
  body.replaceChildren(notice(),name,email,password,btn(txt('تسجيل الدخول','Sign in'),()=>submit(false),'gold'),btn(txt('إنشاء حساب جديد','Create account'),()=>submit(true),'blue'),status);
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
   }await draw();},status);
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
    el('p',{},txt('تأكيد خصم 100 جوهرة من حساب Supabase الجديد؟','Confirm spending 100 gems from the new Supabase account?')),
    btn(txt('شراء · 100 💎','Buy · 100 💎'),()=>{confirm.close();runIdentity('buy_card');},'gold')]);
  };
  const stat=(label,value)=>el('div',{},el('b',{},String(value)),el('small',{},label));
  const avatar=img(`hud_elements/avatar${profile.avatar % 5}`,'profile-portrait','');
  body.replaceChildren(notice(),el('div',{class:'player-profile-heading'},avatar,el('h3',{},profile.name),el('b',{dir:'ltr',class:'player-public-id'},`ID · ${profile.playerId}`)),
   el('p',{dir:'ltr',class:'note'},data.session.user.email||''),
   el('div',{class:'journal-stats'},stat(txt('المستوى السحابي','Cloud level'),profile.level),stat(txt('نجوم','Stars'),profile.stars),stat(txt('حياة','Lives'),profile.lives),stat(txt('عملات','Coins'),profile.coins),stat(txt('جواهر','Gems'),profile.gems),stat(txt('بطاقات الاسم','Rename cards'),profile.renameCards)),
   el('p',{class:'note'},txt(`المخزون: 🔨 ${profile.inventory.hammer} · ➶ ${profile.inventory.arrow} · ◉ ${profile.inventory.cannon} · ⇄ ${profile.inventory.shuffle}`,`Inventory: 🔨 ${profile.inventory.hammer} · ➶ ${profile.inventory.arrow} · ◉ ${profile.inventory.cannon} · ⇄ ${profile.inventory.shuffle}`)),
   el('p',{class:'note'},txt('بطاقة مجانية واحدة عند وصول التقدم الموثّق على السيرفر إلى المستوى 10. التقدم المحلي لم يُنقل بعد.','One free rename card when server-validated progress reaches level 10. Local progress is not migrated yet.')),
   pending?el('div',{class:'card'},el('p',{},txt('طلب بطاقة أو تغيير اسم ينتظر التأكيد؛ لا تبدأ طلبًا جديدًا.','A card/name request awaits confirmation; do not start a new one.')),btn(txt('تأكيد نفس الطلب مجددًا','Reconfirm same request'),()=>runIdentity(pending.action,pending.value),'gold')):el('div',{class:'profile-name-controls'},name,
    btn(txt('تغيير الاسم · بطاقة واحدة','Rename · one card'),rename,'gold',{'disabled':profile.renameCards<1}),
    btn(txt('شراء بطاقة · 100 💎','Buy card · 100 💎'),purchaseCard,'blue',{'disabled':profile.gems<100})),
   btn(txt('متجر الحساب الجديد','New account shop'),()=>{m.close();openSupabaseShop(profile.uid);},'gold',{'data-supabase-shop':'true'}),
   btn(txt('تحديث الملف','Refresh profile'),()=>action(draw,status),'blue small'),
   btn(txt('تسجيل الخروج','Sign out'),()=>action(async()=>{const {error}=await c.auth.signOut();if(error)throw error;await draw();},status),'blue'),status);

 }
 body.append(el('p',{},txt('جارٍ الاتصال…','Connecting…')));
 const initialize=()=>draw().catch(error=>{
  if(!closed&&m.root.isConnected)body.replaceChildren(notice(),el('p',{role:'alert'},supabaseMessage(error,en)),btn(txt('إعادة المحاولة','Retry'),initialize,'blue'),btn(txt('إزالة جلسة الحساب الجديد من الجهاز','Clear new account session on this device'),async()=>{const c=await getSupabase();const {error}=await c.auth.signOut({scope:'local'});if(!error)initialize();},'blue small'));
 });
 // Modal removal prevents delayed responses from touching another screen. No auth changes on close.
 const observer=new MutationObserver(()=>{if(!m.root.isConnected){closed=true;epoch++;observer.disconnect();}});
 observer.observe(m.root.parentNode,{childList:true});initialize();return m;
}
