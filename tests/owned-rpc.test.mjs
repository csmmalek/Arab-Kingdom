import test from 'node:test';
import assert from 'node:assert/strict';
import {createOwnedRpc} from '../js/cloud/owned-rpc.js';
test('community transport pins bearer and rejects an account switch during request',async()=>{
 let owner='A',header,calls=0,switchOnResponse=false;
 const rpc=createOwnedRpc({getOwner:()=>owner,getClient:async()=>({auth:{getSession:async()=>({data:{session:{user:{id:'A'},access_token:'fixture-only'}}})},rpc:()=>{calls++;return {setHeader(k,v){header=[k,v];return this;},async abortSignal(){if(switchOnResponse)owner='B';return {data:{ok:true}};}};}})});
 assert.deepEqual(await rpc('daily'),{ok:true});assert.deepEqual(header,['Authorization','Bearer fixture-only']);switchOnResponse=true;await assert.rejects(rpc('daily'),/ACCOUNT_CHANGED/);assert.equal(calls,2);
});
test('changed SDK identity cannot send a mutation for the newly selected account',async()=>{
 const rpc=createOwnedRpc({getOwner:()=> 'A',getClient:async()=>({auth:{getSession:async()=>({data:{session:{user:{id:'B'}}}})},rpc:()=>{throw Error('must not send');}})});await assert.rejects(rpc('order'),/ACCOUNT_CHANGED/);
});
