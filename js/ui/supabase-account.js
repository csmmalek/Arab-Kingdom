import {openSupabaseShop} from './supabase-shop.js';
import {getSupabase,initializeSupabaseProfile,supabaseMessage} from '../supabase/client.js';
import {el,btn,modal} from './dom.js';
import {db} from './store.js';
export function openSupabaseAccount(){
 const en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar,body=el('div',{class:'supabase-account'});
 const m=modal(txt('حساب المملكة الجديد','New kingdom account'),body);let busy=false,closed=false,epoch=0;
 const notice=()=>el('p',{class:'note'},txt('Supabase · ربط الحسابات قيد النقل. هذا الحساب مستقل عن Firebase القديم. متجر العملة الجديد متاح؛ الدردشة ورفع التقدم لم تُنقل بعد، ولا توجد مزامنة تلقائية حاليًا.','Supabase · account migration in progress. Separate from old Firebase accounts. The new currency shop is available; chat and progress upload are not migrated. No automatic synchronization yet.'));
 const errorBox=()=>el('p',{class:'note',role:'status','aria-live':'polite'});
 const field=(label,type='text')=>el('input',{class:'field',type,placeholder:label,'aria-label':label,dir:type==='email'||type==='password'?'ltr':undefined,autocomplete:type==='password'?'current-password':type==='email'?'email':'nickname'});
 async function action(fn,status){
  if(busy||closed||!m.root.isConnected)return;busy=true;
  body.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{await fn();}catch(error){if(!closed&&status.isConnected)status.textContent=supabaseMessage(error,en);}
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
  const profile=await initializeSupabaseProfile();
  if(closed||ticket!==epoch||!m.root.isConnected)return;
  const name=field(txt('اسم اللاعب','Player name')),status=errorBox();name.value=profile.name;name.maxLength=24;
  body.replaceChildren(notice(),el('h3',{},profile.name),el('p',{dir:'ltr'},data.session.user.email||''),
   el('p',{class:'note'},txt(`رصيد الحساب الجديد على السيرفر: ${profile.coins} عملة · ${profile.gems} جوهرة.`,`New account server balance: ${profile.coins} coins · ${profile.gems} gems.`)),btn(txt('متجر الحساب الجديد','New account shop'),()=>{m.close();openSupabaseShop(profile.uid);},'gold',{'data-supabase-shop':'true'}),name,
   btn(txt('حفظ الاسم','Save name'),()=>action(async()=>{
    if(!name.value.trim())return;const {error}=await c.rpc('ak_update_cosmetics',{p_name:name.value.replace(/[<>\p{Cc}]/gu,'').trim().slice(0,24),p_avatar:profile.avatar});if(error)throw error;await draw();
   },status),'gold'),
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
