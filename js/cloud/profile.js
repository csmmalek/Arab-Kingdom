import {getSupabase} from '../supabase/client.js';
import {community,refreshProfile} from './client.js';
export const syncProfileNow=async()=>({profile:await refreshProfile()});
export async function updateCosmeticProfile(patch){const c=await getSupabase(),{data,error}=await c.rpc('ak_player_profile');if(error)throw error;const p=data;const r=await c.rpc('ak_update_cosmetics',{p_name:patch.name??p.name,p_avatar:patch.avatar??p.avatar});if(r.error)throw r.error;return refreshProfile();}
export const fetchLeaderboard=()=>community('players');
export async function fetchMyTransactions(){const c=await getSupabase(),{data,error}=await c.from('ak_purchase_receipts').select('*').order('created_at',{ascending:false}).limit(30);if(error)throw error;return data;}
