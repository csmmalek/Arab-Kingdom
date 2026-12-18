import {community,getCloudState} from './client.js';
export const sendFriendRequest=targetUid=>community('friendRequest',{targetUid});
export const removeFriend=targetUid=>community('friendRemove',{targetUid});
export const blockUser=targetUid=>community('block',{targetUid});
export const unblockUser=targetUid=>community('unblock',{targetUid});
export async function listFriends(){return (await community('friends')).filter(f=>f.status==='accepted').map(f=>({...f,friendUid:f.uid}));}
export const listBlockedUsers=()=>community('blocks');
export async function listIncomingRequests(){return (await community('friends')).filter(f=>f.status==='pending'&&f.receiver===getCloudState().user?.uid).map(f=>({...f,id:f.sender,fromUid:f.sender,fromName:f.name}));}
export async function listOutgoingRequests(){return (await community('friends')).filter(f=>f.status==='pending'&&f.sender===getCloudState().user?.uid).map(f=>({...f,id:f.receiver,toUid:f.receiver,toName:f.name}));}
export const respondFriendRequest=(targetUid,action)=>community(action==='accept'||action==='accepted'?'friendAccept':'friendRemove',{targetUid});
export const listDiscoverablePlayers=()=>community('players');
