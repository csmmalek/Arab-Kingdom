// Durable, owner-bound admin commands. A timeout is not a rejection.
export function createAdminIntent({storage,getOwner,call,keyPrefix}){
 const fail=code=>{throw Object.assign(Error(code),{code});};
 function pending(owner){const raw=storage.getItem(keyPrefix+owner);if(!raw)return null;let data;try{data=JSON.parse(raw);}catch{fail('ADMIN_INTENT_CORRUPT');}if(data?.owner!==owner||typeof data.op!=='string'||typeof data.payload?.id!=='string')fail('ADMIN_INTENT_CORRUPT');return data;}
 async function send(owner,op,payload){
  if(!owner||getOwner()!==owner)fail('ACCOUNT_CHANGED');
  const old=pending(owner);if(old&&(old.op!==op||JSON.stringify(old.payload)!==JSON.stringify(payload)))fail('ADMIN_INTENT_PENDING');
  storage.setItem(keyPrefix+owner,JSON.stringify({owner,op,payload}));
  try{const ack=await call(op,payload);if(getOwner()!==owner)fail('ACCOUNT_CHANGED');if(ack?.id!==payload.id||typeof ack.duplicate!=='boolean')fail('ADMIN_ACK_UNCERTAIN');storage.removeItem(keyPrefix+owner);return ack;}
  catch(error){if(getOwner()===owner&&['22023','42501','P0001','40001'].includes(error.code))storage.removeItem(keyPrefix+owner);throw error;}
 }
 return {pending,send,retry(owner){const item=pending(owner);if(!item)fail('ADMIN_INTENT_EMPTY');return send(owner,item.op,item.payload);}};
}
