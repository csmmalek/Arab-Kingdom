import {EMOJIS} from '../config/emoji.js';
import {community} from './client.js';
export const sendChatMessage=p=>community('sendMessage',{...p,text:p.sticker&&EMOJIS.includes(p.sticker)?`:sticker:${p.sticker}:`:p.text||''});
export const listDmThreads=async()=>[];
// Poll only while mounted/visible. Reads are authorized by the RPC for each channel.
export async function subscribeChat(params,onMessages,onError){let stopped=false,timer;
 const run=async()=>{if(stopped)return;if(!document.querySelector('.chat-body')){stopped=true;return;}try{if(!document.hidden){const rows=await community('messages',params);if(!stopped)onMessages(rows.map(row=>{const sticker=/^:sticker:([a-z_]+):$/.exec(row.text||'')?.[1];return sticker&&EMOJIS.includes(sticker)?{...row,text:'',sticker}:row;}));}}catch(e){if(!stopped)onError?.(e);}finally{if(!stopped)timer=setTimeout(run,5000);}};
 await run();return ()=>{stopped=true;clearTimeout(timer);};
}
