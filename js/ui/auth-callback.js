import {App} from '../vendor/capacitor-app.js';
import {getSupabase} from '../supabase/client.js';
export const AUTH_REDIRECT='com.arabkingdom.game://auth';
export function mountAuthCallback(){
 if(!globalThis.Capacitor?.isNativePlatform?.())return;
 const accept=async value=>{
  try{const url=new URL(value);if(url.protocol!=='com.arabkingdom.game:'||url.host!=='auth')return;
   const params=new URLSearchParams(url.hash.slice(1)),access_token=params.get('access_token'),refresh_token=params.get('refresh_token');
   if(!access_token||!refresh_token)return;
   const c=await getSupabase(),{error}=await c.auth.setSession({access_token,refresh_token});if(error)throw error;
   document.dispatchEvent(new Event('supabase:recovery'));
  }catch{document.dispatchEvent(new Event('supabase:callback-error'));}
 };
 App.addListener('appUrlOpen',event=>accept(event.url)).catch(()=>{});
 App.getLaunchUrl().then(event=>{if(event?.url)accept(event.url);}).catch(()=>{});
}
