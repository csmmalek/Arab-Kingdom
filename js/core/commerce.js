// Local currency purchases; cash top-ups require server approval, never a client gem grant.
export const GEM_PACKS=[
 {id:'g1000',gems:1000,cents:99,art:'gems-small'},
 {id:'g5500',gems:5500,cents:449,art:'gems-pile'},
 {id:'g12000',gems:12000,cents:899,art:'gems-bag'},
 {id:'g26000',gems:26000,cents:1799,art:'gems-open-bag'},
 {id:'g70000',gems:70000,cents:4499,art:'gems-chest'},
 {id:'g150000',gems:150000,cents:8999,art:'gems-chest'},
];
export const COIN_PACKS=[
 {id:'c500',coins:500,gems:10,art:'coins-1'}, {id:'c1500',coins:1500,gems:25,art:'coins-2'},
 {id:'c4000',coins:4000,gems:60,art:'coins-3'}, {id:'c10000',coins:10000,gems:140,art:'coins-4'},
 {id:'c25000',coins:25000,gems:325,art:'coins-5'}, {id:'c60000',coins:60000,gems:720,art:'coins-6'},
];
export const CHESTS=[
 {id:'snow',name:'صندوق الثلج',en:'Snow chest',currency:'coins',cost:1200,rewards:{gems:12,hammer:1},art:'gems-bag'},
 {id:'royal',name:'الصندوق الملكي',en:'Royal chest',currency:'gems',cost:60,rewards:{coins:3000,hammer:2,arrow:1},art:'gems-open-bag'},
 {id:'treasure',name:'خزنة القصر',en:'Palace vault',currency:'gems',cost:150,rewards:{coins:9000,hammer:3,arrow:2,cannon:1,shuffle:2},art:'gems-chest'},
];
const valid=n=>Number.isSafeInteger(n)&&n>=0;
export const usd=cents=>`$${(cents/100).toFixed(2)}`;
export const packDiscount=pack=>Math.max(0,Math.round((1-pack.cents/(pack.gems/1000*99))*100));
export function normalizePhone(value){
 if(typeof value!=='string')return null;
 const digits=value.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[\s()-]/g,'');
 const phone=digits.startsWith('00')?'+'+digits.slice(2):digits;
 return /^\+[1-9]\d{7,14}$/.test(phone)?phone:null;
}
export function makeOrderDraft(packId,phone,playerId,id,now=Date.now()){
 const pack=GEM_PACKS.find(p=>p.id===packId),number=normalizePhone(phone);
 if(!pack||!number||typeof playerId!=='string'||!playerId||typeof id!=='string'||!id||!valid(now))throw new Error('INVALID_ORDER');
 return {id,playerId,phone:number,packId:pack.id,gems:pack.gems,cents:pack.cents,currency:'USD',status:'draft',createdAt:now};
}
export function buyLocal(player,item){
 if(!item||!['coins','gems'].includes(item.currency)||!valid(item.cost)||item.cost<=0||!valid(player[item.currency]))return 'invalid';
 if(player[item.currency]<item.cost)return 'funds';
 const next={coins:player.coins,gems:player.gems,boosters:{...player.boosters}};
 for(const [key,value]of Object.entries(item.rewards)){
  if(!valid(value))return 'invalid';
  if(['coins','gems'].includes(key)){if(!valid(next[key])||!valid(next[key]+value))return 'invalid';next[key]+=value;}
  else if(['hammer','arrow','cannon','shuffle'].includes(key)){const amount=next.boosters[key]??0;if(!valid(amount)||!valid(amount+value))return 'invalid';next.boosters[key]=amount+value;}else return 'invalid';
 }
 next[item.currency]-=item.cost;Object.assign(player,next);return 'ok';
}
