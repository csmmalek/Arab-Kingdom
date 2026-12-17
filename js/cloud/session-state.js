// Session identity is applied synchronously; late network responses cannot
// resurrect an old account or replace a newer wallet snapshot.
export function createSessionState({readSession,loadProfile,emit=()=>{}}){
 const state={ready:false,configured:true,user:null,profile:null,isAdmin:false,walletStatus:'UNKNOWN',connectionError:null,refreshing:false};let revision=0;
 const publish=type=>emit(type,{...state});
 function acceptSession(session){
  const old=state.user?.uid||'',user=session?.user,uid=user?.id||'';
  revision++;state.user=uid?{...user,uid,emailVerified:!!user.email_confirmed_at,isAnonymous:!!user.is_anonymous}:null;
  if(old!==uid||!uid){state.profile=null;state.isAdmin=false;state.walletStatus='UNKNOWN';state.connectionError=null;state.refreshing=false;emit('auth',{...state,switchedAccount:!!old&&!!uid});publish('profile');}
 }
 async function refresh(){
  const ticket=++revision;state.refreshing=true;publish('connection');
  try{
   const session=await readSession();if(ticket!==revision)return null;
   const user=session?.user,uid=user?.id||'';
   if((state.user?.uid||'')!==uid){
    const old=state.user?.uid;state.user=uid?{...user,uid,emailVerified:!!user.email_confirmed_at,isAnonymous:!!user.is_anonymous}:null;
    state.profile=null;state.isAdmin=false;state.walletStatus='UNKNOWN';emit('auth',{...state,switchedAccount:!!old&&!!uid});publish('profile');
   }
   if(!uid){state.connectionError=null;return null;}
   const result=await loadProfile(uid);if(ticket!==revision)return null;
   if(result.profile?.uid!==uid)throw Error('ACCOUNT_CHANGED');
   state.profile=result.profile;state.isAdmin=!!result.isAdmin;state.connectionError=null;publish('profile');return state.profile;
  }catch(error){if(ticket===revision){state.connectionError=error.message||'NETWORK_ERROR';publish('connection');}throw error;}
  finally{if(ticket===revision){state.ready=true;state.refreshing=false;publish('connection');publish('ready');}}
 }
 function setWalletStatus(uid,status){if(!uid||state.user?.uid!==uid)return false;state.walletStatus=status;publish('wallet-status');return true;}
 return {getState:()=>({...state}),acceptSession,refresh,setWalletStatus};
}
