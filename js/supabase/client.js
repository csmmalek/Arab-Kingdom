import {SUPABASE} from '../config/supabase.js';
let clientPromise;
export async function getSupabase(){
 if(!SUPABASE.enabled)throw new Error('SUPABASE_DISABLED');
 if(!clientPromise)clientPromise=import('../vendor/supabase.js').then(({createClient})=>createClient(SUPABASE.url,SUPABASE.publishableKey,{
  auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'arab-kingdom-supabase-auth-v1'},
 })).catch(error=>{clientPromise=null;throw error;});
 return clientPromise;
}
export async function initializeSupabaseProfile(){
 const c=await getSupabase(),{data:auth,error:authError}=await c.auth.getUser();
 if(authError)throw authError;if(!auth.user)throw new Error('AUTH_REQUIRED');
 const name=String(auth.user.user_metadata?.name||'Player').replace(/[<>\p{Cc}]/gu,'').trim().slice(0,24)||'Player';
 const {data,error}=await c.rpc('ak_init_player',{p_name:name,p_avatar:3});
 if(error)throw error;return data;
}
export function supabaseMessage(error,en=false){
 if(error?.message==='AUTH_REQUIRED')return en?'Sign in to your cloud account first.':'سجّل الدخول إلى حسابك السحابي أولًا.';
 if(error?.message==='ACCOUNT_CHANGED')return en?'The account changed. Reopen this screen.':'تغيّر الحساب؛ افتح هذه الشاشة مجددًا.';
 if(error?.status===429)return en?'Too many attempts. Please wait.':'محاولات كثيرة؛ انتظر قليلًا.';
 if(error?.code==='invalid_credentials')return en?'Incorrect email or password.':'البريد أو كلمة المرور غير صحيحة.';
 if(error?.code==='email_not_confirmed')return en?'Confirm your email first.':'أكّد بريدك الإلكتروني أولًا.';
 if(error?.name==='TypeError'||/fetch|network/i.test(error?.message||''))return en?'Cannot reach the server. Check your connection.':'تعذر الوصول للسيرفر؛ تحقق من الاتصال.';
 return en?'Could not complete the request. Try again.':'تعذر إكمال الطلب؛ حاول مجددًا.';
}
