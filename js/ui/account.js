import {initCloud,getCloudState,refreshProfile} from '../cloud/client.js';
import {applyServerProfile,clearServerProfile} from './store.js';
import {openSupabaseAccount} from './supabase-account.js';
import {fetchLeaderboard} from '../cloud/profile.js';
import {listClans,joinClan} from '../cloud/clans.js';
export const openAccount=openSupabaseAccount;
export const cloudStatus=()=>getCloudState().user?.email||'Supabase';
export const cloudState=()=>{const s=getCloudState();return {...s,signedIn:!!s.user,emailVerified:!!s.user?.emailVerified,isAnonymous:!!s.user?.isAnonymous};};
export const isCloudAdmin=async()=>{await initCloud();return getCloudState().isAdmin;};
export const pullProfile=async()=>({profile:await refreshProfile()});
export const syncSoon=()=>{};
export const cloudTopPlayers=fetchLeaderboard;
export const cloudClans=listClans;
export const cloudJoinClan=joinClan;
export function initBackendUi(){
 const apply=()=>{const s=getCloudState();if(s.profile)applyServerProfile(s.profile);else if(!s.user)clearServerProfile();document.dispatchEvent(new Event('cloud:changed'));};
 document.addEventListener('supabase:auth',event=>{if(!event.detail?.user||event.detail?.switchedAccount)clearServerProfile();});
 document.addEventListener('supabase:profile',apply);initCloud().then(apply).catch(()=>document.dispatchEvent(new Event('cloud:changed')));
}
