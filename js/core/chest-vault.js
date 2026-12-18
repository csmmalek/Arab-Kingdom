// Chest rarities are separate from the album's three card rarities.
export const VAULT_TIERS=[
 {tier:1,rarity:'COMMON',profile:'wooden',ar:'الصندوق الخشبي',en:'Wooden chest'},
 {tier:2,rarity:'RARE',profile:'silver',ar:'الصندوق الفضي',en:'Silver chest'},
 {tier:3,rarity:'EPIC',profile:'crystal',ar:'صندوق الكريستال',en:'Crystal chest'},
 {tier:4,rarity:'LEGENDARY',profile:'golden',ar:'الصندوق الأسطوري',en:'Legendary chest'},
 {tier:5,rarity:'MYTHICAL',profile:'arabian',ar:'كنز المملكة',en:'Kingdom treasure'},
];
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function vaultIntent(uid,tier,action,requestId){
 if(!uuid(uid)||!uuid(requestId)||!Number.isInteger(tier)||tier<1||tier>5||!['start','key','claim'].includes(action))throw Error('INVALID_VAULT_INTENT');
 return {version:1,uid,tier,action,requestId};
}
export function readVaultIntent(raw,uid){
 if(raw===null)return null;
 if(raw?.version!==1||raw.uid!==uid)throw Error('INVALID_VAULT_INTENT');
 return vaultIntent(raw.uid,raw.tier,raw.action,raw.requestId);
}
export function vaultAcknowledged(intent,result){return result?.uid===intent.uid&&result.requestId===intent.requestId&&result.tier===intent.tier&&result.action===intent.action&&typeof result.duplicate==='boolean'&&result.rewards!==null&&typeof result.rewards==='object'&&!Array.isArray(result.rewards);}
export function chestStatus(chest,serverTime){
 if(chest.openedAt)return 'opened';if(!chest.earned)return 'locked';
 if(!chest.unlockAt)return 'sealed';const due=Date.parse(chest.unlockAt);
 return Number.isFinite(due)&&serverTime>=due?'ready':'unlocking';
}
export function chestSeconds(chest,serverTime){const due=Date.parse(chest.unlockAt);return Number.isFinite(due)?Math.max(0,Math.ceil((due-serverTime)/1000)):0;}
