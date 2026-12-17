import {createOwnedRpc} from './owned-rpc.js';import {getSupabase} from '../supabase/client.js';import {getCloudState} from './client.js';
export const levelAdmin=createOwnedRpc({getClient:getSupabase,getOwner:()=>getCloudState().user?.uid,rpcName:'ak_level_admin'});
