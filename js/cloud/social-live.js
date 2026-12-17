import {getSupabase} from '../supabase/client.js';
import {getCloudState} from './client.js';
// View-owned invalidations only. Every read still goes through authorized RPC.
// Fallback is bounded/visible-only; no lobby remount and no balance from payloads.
export function watchSocial(root,onChange,{tables=['ak_friends','ak_help_requests','ak_messages','ak_social_signals'],fallbackMs=15000,onOwnerChange=()=>{}}={}){
 const owner=getCloudState().user?.uid;let stopped=false,channel=null,client=null,epoch=0,timer=null,fallback=null,busy=false,again=false;
 const active=()=>!stopped&&root.isConnected&&getCloudState().user?.uid===owner&&!document.hidden&&navigator.onLine!==false;
 async function run(){timer=null;if(!active())return;if(busy){again=true;return;}busy=true;try{await onChange();}catch{}finally{busy=false;if(again){again=false;queue();}}}
 function queue(){if(active()&&timer===null)timer=setTimeout(run,80);}
 function detach(){epoch++;if(timer!==null)clearTimeout(timer);timer=null;clearInterval(fallback);fallback=null;if(client&&channel)client.removeChannel(channel).catch(()=>{});client=null;channel=null;}
 async function sync(){
  if(stopped)return;if(!root.isConnected){dispose();return;}if(getCloudState().user?.uid!==owner){dispose();onOwnerChange();return;}
  if(!active()){detach();return;}if(channel)return;clearInterval(fallback);fallback=null;const token=++epoch;
  try{const c=await getSupabase();if(token!==epoch||!active())return;client=c;channel=c.channel(`social:${owner}:${crypto.randomUUID()}`);
   for(const table of new Set([...tables,'ak_social_signals']))for(const event of ['INSERT','UPDATE'])channel.on('postgres_changes',{event,schema:'public',table},()=>{if(token===epoch)queue();});
   channel.subscribe(status=>{if(token!==epoch)return;document.dispatchEvent(new CustomEvent('supabase:social-status',{detail:{status}}));if(status==='SUBSCRIBED')queue();});
   fallback=setInterval(queue,fallbackMs);queue();
  }catch{if(token===epoch)fallback=setInterval(()=>{queue();sync();},fallbackMs);}
 }
 const observer=new MutationObserver(()=>{if(!root.isConnected)dispose();});
 function dispose(){if(stopped)return;stopped=true;detach();observer.disconnect();document.removeEventListener('visibilitychange',sync);document.removeEventListener('supabase:auth',sync);document.removeEventListener('social:refresh',queue);window.removeEventListener('online',sync);window.removeEventListener('offline',sync);}
 queueMicrotask(()=>{if(!owner||!root.isConnected)return dispose();observer.observe(document.body,{childList:true,subtree:true});document.addEventListener('visibilitychange',sync);document.addEventListener('supabase:auth',sync);document.addEventListener('social:refresh',queue);window.addEventListener('online',sync);window.addEventListener('offline',sync);sync();});
 return {refresh:queue,dispose};
}
