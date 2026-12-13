// Compatibility names are kept for UI modules; the only transport is Supabase.
import {getSupabase,initializeSupabaseProfile} from '../supabase/client.js';
const state={ready:false,configured:true,user:null,profile:null,isAdmin:false,connectionError:null};
let started,epoch=0;
const emit=(type,extra={})=>document.dispatchEvent(new CustomEvent(`supabase:${type}`,{detail:{...state,...extra}}));
export const getCloudState=()=>({...state});
export async function community(op,data={}){const c=await getSupabase(),r=await c.rpc('ak_community',{p_op:op,p_data:data});if(r.error)throw r.error;return r.data;}
export async function refreshProfile(){
 const ticket=++epoch,c=await getSupabase(),{data,error}=await c.auth.getSession();if(error)throw error;
 const uid=data.session?.user?.id,previous=state.user?.uid;
 state.user=uid?{...data.session.user,uid,emailVerified:!!data.session.user.email_confirmed_at,isAnonymous:!!data.session.user.is_anonymous}:null;
 if(previous!==uid){state.profile=null;state.isAdmin=false;emit('auth',{switchedAccount:!!previous&&!!uid});}
 if(!uid){state.profile=null;state.isAdmin=false;emit('profile');return null;}
 await initializeSupabaseProfile();
 const [profile,extra]=await Promise.all([c.rpc('ak_player_profile'),community('state')]);if(profile.error)throw profile.error;
 if(ticket!==epoch)return null;
 state.profile={...profile.data,boosters:profile.data.inventory,lifeAt:profile.data.lives<5?Number(profile.data.lifeAt)+25*60000:0,clanId:extra.clanId||'',clanRole:profile.data.clanRole||'',bio:profile.data.bio||''};state.isAdmin=extra.isAdmin;state.connectionError=null;emit('profile');emit('auth');return state.profile;
}
export function initCloud(){
 if(started)return started;
 started=(async()=>{const c=await getSupabase();c.auth.onAuthStateChange(()=>{setTimeout(()=>refreshProfile().catch(e=>{state.connectionError=e.message;}),0);});try{await refreshProfile();}finally{state.ready=true;emit('ready');}return {...state};})();
 return started.catch(e=>{started=null;throw e;});
}
export async function callFunction(name,payload={}){
 if(name==='initPlayerProfile')return {profile:await refreshProfile()};
 const map={createClan:'createClan',joinClan:'joinClan',leaveClan:'leaveClan',updateClanSettings:'updateClan',kickClanMember:'kick',transferClanLeadership:'transfer',sendFriendRequest:'friendRequest',removeFriend:'friendRemove',blockUser:'block',unblockUser:'unblock',submitReport:'report',sendChatMessage:'sendMessage'};
 if(map[name])return community(map[name],payload);
 throw Object.assign(new Error('This operation requires the current Supabase service.'),{code:'UNSUPPORTED_OPERATION'});
}
