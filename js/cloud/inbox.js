import {createOwnedRpc} from './owned-rpc.js';
import {getSupabase} from '../supabase/client.js';
import {getCloudState} from './client.js';
export const inbox=createOwnedRpc({getClient:getSupabase,getOwner:()=>getCloudState().user?.uid,rpcName:'ak_inbox'});
