import {watchSocial} from './social-live.js';
import {EMOJIS} from '../config/emoji.js';
import {community,getCloudState} from './client.js';
export const sendChatMessage=p=>community('sendMessage',{...p,text:p.sticker&&EMOJIS.includes(p.sticker)?`:sticker:${p.sticker}:`:p.text||''});
export const listDmThreads=async()=>[];
// Event-driven reads with a visible-only fallback; caller owns the mounted root.
export async function subscribeChat(params,onMessages,onError,root=document.querySelector('.chat-body')){
 let stopped=false;const owner=getCloudState().user?.uid;
 const load=async()=>{try{const rows=await community('messages',params);if(!stopped&&root?.isConnected&&getCloudState().user?.uid===owner)onMessages(rows.map(row=>{const sticker=/^:sticker:([a-z_]+):$/.exec(row.text||'')?.[1];return sticker&&EMOJIS.includes(sticker)?{...row,text:'',sticker}:row;}));}catch(e){if(!stopped&&root?.isConnected&&getCloudState().user?.uid===owner)onError?.(e);}};
 const watch=watchSocial(root,load,{tables:['ak_messages','ak_friends']});await load();return ()=>{stopped=true;watch.dispose();};
}
