// Accept ONLY acknowledged responses from existing owner-pinned services.
// Shape validation is NOT cryptographic proof and NEVER authorizes a grant.
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const quantity=n=>Number.isSafeInteger(n)&&n>0;
const allowed=new Set(['coins','gems','hammer','arrow','cannon','shuffle']);
export const CARD_RARITY=Object.freeze(['COMMON','COMMON','COMMON','RARE','RARE','EPIC']);
export function presentationFromReceipt({owner,requestId,source,itemId,receipt}){
 if(!uuid(owner)||!uuid(requestId)||!receipt||receipt.requestId!==requestId||typeof receipt.duplicate!=='boolean')throw Error('INVALID_PRESENTATION_RECEIPT');
 let rewards;
 if(source==='chest'){
  if(!['chest:snow','chest:royal','chest:treasure'].includes(itemId)||receipt.itemId!==itemId||!receipt.rewards||typeof receipt.rewards!=='object'||Array.isArray(receipt.rewards))throw Error('INVALID_CHEST_RECEIPT');
  rewards=Object.entries(receipt.rewards).map(([kind,amount])=>{if(!allowed.has(kind)||!quantity(amount))throw Error('INVALID_REWARD_AMOUNT');return Object.freeze({kind,amount});});
 }else if(source==='vault'){
  if(receipt.uid!==owner||!Number.isInteger(receipt.tier)||receipt.tier<1||receipt.tier>5||!['key','claim'].includes(receipt.action)||!receipt.rewards||typeof receipt.rewards!=='object'||Array.isArray(receipt.rewards))throw Error('INVALID_VAULT_RECEIPT');
  rewards=Object.entries(receipt.rewards).map(([kind,amount])=>{if(!allowed.has(kind)||!quantity(amount))throw Error('INVALID_REWARD_AMOUNT');return Object.freeze({kind,amount});});
 }else if(source==='cards'){
  if(receipt.uid!==owner||receipt.operation!=='pack'||!Array.isArray(receipt.cards)||![1,5].includes(receipt.cards.length))throw Error('INVALID_CARD_RECEIPT');
  rewards=receipt.cards.map(card=>{if(!Number.isInteger(card)||card<1||card>72)throw Error('INVALID_CARD_ID');return Object.freeze({kind:'card',card,rarity:CARD_RARITY[(card-1)%6],amount:1});});
 }else throw Error('INVALID_REWARD_SOURCE');
 if(!rewards.length)throw Error('EMPTY_REWARDS');
 return Object.freeze({owner,requestId,source,rewards:Object.freeze(rewards),alreadyGranted:true});
}
// Session-scoped visual deduplication only. Real idempotency stays on Supabase.
export class RewardManager{
 #owner;#seen=new Set();#active=null;
 constructor(owner){if(!uuid(owner))throw Error('INVALID_OWNER');this.#owner=owner;}
 begin(descriptor){
  if(descriptor?.owner!==this.#owner||descriptor.alreadyGranted!==true||!Object.isFrozen(descriptor)||!Object.isFrozen(descriptor.rewards))throw Error('INVALID_PRESENTATION_DESCRIPTOR');
  const id=descriptor.source+':'+descriptor.requestId;if(this.#active||this.#seen.has(id))return false;
  this.#seen.add(id);this.#active=descriptor;return true;
 }
 get active(){return this.#active;}
 dismiss(){const receipt=this.#active;this.#active=null;return receipt;}
 dispose(){this.#active=null;this.#seen.clear();this.#owner=null;}
}
