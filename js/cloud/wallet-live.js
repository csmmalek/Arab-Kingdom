// Realtime events invalidate a snapshot; they never credit balances on the client.
// One channel/owner and one refresh in flight. Late callbacks cannot cross owners.
export function createWalletLive({getClient,refresh,isVisible=()=>!document.hidden,isOnline=()=>navigator.onLine!==false,setTimer=setTimeout,clearTimer=clearTimeout,onError=()=>{},onStatus=()=>{},setPollTimer=setTimeout,clearPollTimer=clearTimeout,pollMs=30000}){
 let owner='',channel=null,client=null,generation=0,timer=null,busy=false,dirty=false,disposed=false,degraded=false,pollTimer=null;
 const available=()=>!disposed&&!!owner&&isVisible()&&isOnline();
 function schedule(delay=80){if(!available()||timer!==null)return;timer=setTimer(()=>{timer=null;flush();},delay);}
 async function flush(){if(!available())return;if(busy){dirty=true;return;}busy=true;dirty=false;const ticket=generation,uid=owner;try{await refresh();}catch(error){if(ticket===generation&&uid===owner)onError(error,uid,'refresh');}finally{busy=false;if(dirty)schedule();}}
 function invalidate(){if(!available())return;dirty=true;schedule();}
 function stopFallback(){if(pollTimer!==null)clearPollTimer(pollTimer);pollTimer=null;}
 function fallback(){if(!degraded||!available()||pollTimer!==null)return;const ticket=generation;pollTimer=setPollTimer(()=>{pollTimer=null;if(ticket!==generation||!degraded||!available())return;invalidate();fallback();},Math.max(5000,pollMs));}
 function unavailable(error){degraded=true;onError(error,owner);fallback();}
 function detach(){generation++;degraded=false;stopFallback();if(timer!==null){clearTimer(timer);timer=null;}if(channel&&client)Promise.resolve(client.removeChannel(channel)).catch(()=>{});channel=null;client=null;dirty=false;}
 async function connect(){
  if(!available()||channel)return;const ticket=++generation,uid=owner;onStatus('CONNECTING',uid);
  try{const c=await getClient();if(ticket!==generation||uid!==owner||!available())return;
   client=c;channel=c.channel(`wallet:${uid}`);
   channel.on('postgres_changes',{event:'UPDATE',schema:'public',table:'ak_wallets',filter:`uid=eq.${uid}`},()=>{if(ticket===generation&&owner===uid)invalidate();});
   channel.subscribe(status=>{if(ticket!==generation||owner!==uid)return;onStatus(status,uid);if(status==='SUBSCRIBED'){degraded=false;stopFallback();invalidate();}else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status))unavailable(Error('WALLET_REALTIME_UNAVAILABLE'));});
  }catch(error){if(ticket===generation)unavailable(error);}
 }
 function sync(uid=owner){uid=uid||'';if(disposed)return;if(uid!==owner){detach();owner=uid;}if(!available()){detach();if(owner)onStatus('PAUSED',owner);return;}connect();}
 return {sync,invalidate,dispose(){disposed=true;detach();owner='';}};
}
