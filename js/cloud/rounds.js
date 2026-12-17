import {boundedRequest} from '../supabase/request.js';
import {getSupabase} from '../supabase/client.js';
import {getCloudState,refreshProfile} from './client.js';
import {outbox} from './outbox.js';
import {readConfigSnapshot} from '../core/level-config.js';
const beginKey=uid=>`arab-kingdom-round-start-v1:${uid}`;
export async function beginRound(level){
 const uid=getCloudState().user?.uid;if(!uid)throw Error('AUTH_REQUIRED');
 const c=await getSupabase(),auth=await boundedRequest(c.auth.getSession());if(auth.error)throw auth.error;
 if(auth.data.session?.user?.id!==uid||getCloudState().user?.uid!==uid)throw Error('ACCOUNT_CHANGED');
 let intent;
 try{intent=JSON.parse(localStorage.getItem(beginKey(uid)));}catch{throw Error('START_STORAGE_UNREADABLE');}
 if(intent&&(intent.uid!==uid||intent.level!==level))throw Object.assign(Error('START_PENDING'),{pendingLevel:intent.level});
 if(!intent){intent={uid,level,id:crypto.randomUUID()};localStorage.setItem(beginKey(uid),JSON.stringify(intent));}
 const {data,error}=await c.rpc('ak_begin_layout_round',{p_level:level,p_request_id:intent.id}).setHeader('Authorization',`Bearer ${auth.data.session.access_token}`).abortSignal(AbortSignal.timeout(8000));
 if(error){if(['P0001','22023','42501'].includes(error.code))localStorage.removeItem(beginKey(uid));throw error;}
 if(data?.uid!==uid||data?.level!==level||!Number.isInteger(data.seed)||getCloudState().user?.uid!==uid)throw Error('ACCOUNT_CHANGED');
 const snapshot=readConfigSnapshot(data.configRevision,data.levelConfig);
 if(snapshot.levelConfig?.schema===2&&(snapshot.levelConfig.layout.level!==level||data.ruleset!==2))throw Error('INVALID_LAYOUT_SNAPSHOT');
 localStorage.removeItem(beginKey(uid));Object.assign(data,snapshot);refreshProfile().catch(()=>{});return data;
}
export async function sendVerifiedRound(item){
 const c=await getSupabase(),{data:auth,error:authError}=await boundedRequest(c.auth.getSession());
 if(authError)throw authError;
 if(auth.session?.user?.id!==item.owner||getCloudState().user?.uid!==item.owner)throw Object.assign(Error('ACCOUNT_CHANGED'),{code:'unavailable'});
 const {data,error}=await c.functions.invoke('verify-round',{body:{sessionId:item.payload.sessionId,replay:item.payload.replay},headers:{Authorization:`Bearer ${auth.session.access_token}`},signal:AbortSignal.timeout(15000)});
 if(error){const status=error.context?.status;throw Object.assign(error,{code:status===400||status===404?'invalid-argument':status===403?'permission-denied':'unavailable'});}
 if(data?.uid!==item.owner||data?.sessionId!==item.payload.sessionId||typeof data.duplicate!=='boolean')throw Object.assign(Error('ACK_UNCERTAIN'),{code:'unavailable'});
 if(getCloudState().user?.uid===item.owner)refreshProfile().catch(()=>{});
 return data;
}
export async function submitRound(session,replay){
 if(getCloudState().user?.uid!==session.uid)throw Error('ACCOUNT_CHANGED');
 const result=await outbox.submit('verified',{sessionId:session.id,replay},session.id);await refreshProfile().catch(()=>{});return result;
}
