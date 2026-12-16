import {boundedRequest} from '../supabase/request.js';
// Pin the bearer used for the request. The SDK's shared auth state can change
// between a button click and its asynchronous fetch (e.g. another browser tab).
export function createOwnedRpc({getClient,getOwner,rpcName='ak_community'}){
 return async(op,data={})=>{
  const owner=getOwner();if(!owner)throw Error('AUTH_REQUIRED');
  const c=await getClient(),auth=await boundedRequest(c.auth.getSession());if(auth.error)throw auth.error;
  if(getOwner()!==owner||auth.data.session?.user?.id!==owner)throw Error('ACCOUNT_CHANGED');
  const r=await c.rpc(rpcName,{p_op:op,p_data:data}).setHeader('Authorization',`Bearer ${auth.data.session.access_token}`).abortSignal(AbortSignal.timeout(12000));
  if(getOwner()!==owner)throw Error('ACCOUNT_CHANGED');
  if(r.error)throw r.error;return r.data;
 };
}
