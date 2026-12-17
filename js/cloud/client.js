import {createWalletLive} from './wallet-live.js';
// Compatibility names are kept for UI modules; the only transport is Supabase.
import {getSupabase,initializeSupabaseProfile} from '../supabase/client.js';
import {createOwnedRpc} from './owned-rpc.js';
import {createSessionState} from './session-state.js';
let started,subscribed=false,mounted=false,retryTimer;
const deadline=(promise,ms=10000)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('CLOUD_TIMEOUT')),ms);})]).finally(()=>clearTimeout(timer));};
const emit=(type,detail)=>document.dispatchEvent(new CustomEvent(`supabase:${type}`,{detail}));
export const community=createOwnedRpc({getClient:getSupabase,getOwner:()=>session.getState().user?.uid});
const session=createSessionState({emit,
 readSession:async()=>{const c=await getSupabase(),{data,error}=await deadline(c.auth.getSession());if(error)throw error;return data.session;},
 loadProfile:uid=>deadline((async()=>{
  const c=await getSupabase();if(session.getState().profile?.uid!==uid)await initializeSupabaseProfile();
  const [profile,extra]=await Promise.all([c.rpc('ak_player_profile').abortSignal(AbortSignal.timeout(10000)),community('state')]);if(profile.error)throw profile.error;
  if(profile.data?.uid!==uid)throw Error('ACCOUNT_CHANGED');
  return {profile:{...profile.data,boosters:profile.data.inventory,lifeAt:profile.data.lives<5?Number(profile.data.lifeAt)+25*60000:0,clanId:extra.clanId||'',clanRole:profile.data.clanRole||'',bio:profile.data.bio||''},isAdmin:extra.isAdmin};
 })(),12000)
});
export const getCloudState=session.getState;
export const refreshProfile=()=>session.refresh();
const walletLive=createWalletLive({getClient:getSupabase,refresh:()=>refreshProfile(),onStatus:(status,uid)=>session.setWalletStatus(uid,status),onError:(_error,uid,source)=>{if(source!=='refresh')session.setWalletStatus(uid,'UNAVAILABLE');}});
export function initCloud(){
 if(started)return started;
 started=(async()=>{
  const c=await getSupabase();
  if(!subscribed){subscribed=true;c.auth.onAuthStateChange((_event,value)=>{
   session.acceptSession(value);setTimeout(()=>refreshProfile().catch(()=>{}),0);
  });}
  if(!mounted){mounted=true;
   const syncWallet=()=>walletLive.sync(getCloudState().user?.uid);
   document.addEventListener('supabase:auth',syncWallet);document.addEventListener('supabase:profile',syncWallet);
   window.addEventListener('online',syncWallet);window.addEventListener('offline',syncWallet);document.addEventListener('visibilitychange',syncWallet);
   const retry=()=>{clearTimeout(retryTimer);if(document.hidden||navigator.onLine===false)return;refreshProfile().catch(()=>{});};
   window.addEventListener('online',retry);document.addEventListener('visibilitychange',()=>{if(!document.hidden)retry();});
   document.addEventListener('supabase:connection',()=>{clearTimeout(retryTimer);const s=getCloudState();if(s.connectionError&&s.user&&!document.hidden&&navigator.onLine!==false)retryTimer=setTimeout(retry,30000);});
  }
  await refreshProfile().catch(()=>{});return getCloudState();
 })().catch(error=>{started=null;throw error;});return started;
}
export async function callFunction(name,payload={}){
 if(name==='initPlayerProfile')return {profile:await refreshProfile()};
 const map={createClan:'createClan',joinClan:'joinClan',leaveClan:'leaveClan',updateClanSettings:'updateClan',kickClanMember:'kick',transferClanLeadership:'transfer',sendFriendRequest:'friendRequest',removeFriend:'friendRemove',blockUser:'block',unblockUser:'unblock',submitReport:'report',sendChatMessage:'sendMessage'};
 if(map[name])return community(map[name],payload);
 throw Object.assign(new Error('This operation requires the current Supabase service.'),{code:'UNSUPPORTED_OPERATION'});
}
