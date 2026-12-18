// Owner-bound retry envelope. No client balances, prices or reward amounts are trusted.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function purchaseIntent(uid,itemId,requestId,createdAt=Date.now()){
 if(!UUID.test(uid)||!UUID.test(requestId)||typeof itemId!=='string'||!/^(coin:c\d+|tool:(hammer|arrow|cannon|shuffle)|chest:(snow|royal|treasure))$/.test(itemId)||!Number.isSafeInteger(createdAt)||createdAt<0)throw new Error('INVALID_PURCHASE_INTENT');
 return {version:1,uid,itemId,requestId,createdAt};
}
export function readPurchaseIntent(raw,uid){
 if(raw===null||raw===undefined)return null;
 if(raw.version!==1||raw.uid!==uid)throw new Error('INVALID_PURCHASE_INTENT');
 return purchaseIntent(raw.uid,raw.itemId,raw.requestId,raw.createdAt);
}
export function acknowledgedPurchase(intent,receipt){
 return receipt?.requestId===intent.requestId&&receipt?.itemId===intent.itemId&&typeof receipt?.duplicate==='boolean';
}
