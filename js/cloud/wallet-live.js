// Realtime events invalidate a snapshot; they never credit balances on the client.
// One channel/owner and one refresh in flight. Late callbacks cannot cross owners.
export function createWalletLive({getClient,refresh,isVisible=()=>!document.hidden,isOnline=()=>navigator.onLine!==false,setTimer=setTimeout,clearTimer=clearTimeout,onError=()=>{},onStatus=()=>{}}){
 let owner='',channel=null,client=null,generation=0,timer=null,busy=false,dirty=false,disposed=false;
 const available=()=>!disposed&&!!owner&&isVisible()&&isOnline();
 function schedule(delay=80){if(!available()||timer!==null)return;timer=setTimer(()=>{timer=null;flush();},delay);}
 async function flush(){if(!available())return;if(busy){dirty=true;return;}busy=true;dirty=false;try{await refresh();}catch(error){onError(error);}finally{busy=false;if(dirty)schedule();}}
 function invalidate(){if(!available())return;dirty=true;schedule();}
 function detach(){generation++;if(timer!==null){clearTimer(timer);timer=null;}if(channel&&client)Promise.resolve(client.removeChannel(channel)).catch(onError);channel=null;client=null;dirty=false;}
 async function connect(){
  if(!available()||channel)return;const ticket=++generation,uid=owner;
  try{const c=await getClient();if(ticket!==generation||uid!==owner||!available())return;
   client=c;channel=c.channel(`wallet:${uid}`);
   channel.on('postgres_changes',{event:'UPDATE',schema:'public',table:'ak_wallets',filter:`uid=eq.${uid}`},()=>{if(ticket===generation&&owner===uid)invalidate();});
   channel.subscribe(status=>{if(ticket!==generation||owner!==uid)return;onStatus(status);if(status==='SUBSCRIBED')invalidate();else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')onError(Error('WALLET_REALTIME_UNAVAILABLE'));});
  }catch(error){if(ticket===generation)onError(error);}
 }
 function sync(uid=owner){uid=uid||'';if(disposed)return;if(uid!==owner){detach();owner=uid;}if(!available()){detach();return;}connect();}
 return {sync,invalidate,dispose(){disposed=true;detach();owner='';}};
}
