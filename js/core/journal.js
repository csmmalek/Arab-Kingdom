import {freshLocalWallet,readLocalWallet,readSeason} from './local-rewards.js';
// Device-only statistics. Never a cloud reward proof or a wallet.
const integer=(v,max=1000000)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
export const freshJournal=()=>({version:1,wallet:freshLocalWallet(),season:null,levels:{},receipts:[],days:{},streak:{current:0,best:0},loadout:{companion:'scout',relic:''}});
export function readJournal(raw){
 if(raw?.version!==1||!raw.levels||typeof raw.levels!=='object'||Array.isArray(raw.levels))return freshJournal();
 const days={};
 if(raw.days&&typeof raw.days==='object'&&!Array.isArray(raw.days))for(const [day,v] of Object.entries(raw.days).sort(([a],[b])=>a.localeCompare(b)).slice(-7)){
  if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day&&v&&integer(v.attempts)&&integer(v.wins)&&v.wins<=v.attempts&&integer(v.stars,3000000)&&v.stars<=v.wins*3)days[day]={attempts:v.attempts,wins:v.wins,stars:v.stars};
 }
 const levels={};
 for(const [key,v] of Object.entries(raw.levels).slice(0,500)){
  const n=Number(key);
  if(!Number.isInteger(n)||n<1||n>500||String(n)!==key||!v||!integer(v.attempts)||!integer(v.wins)||v.wins>v.attempts||!integer(v.bestStars,3)||!integer(v.bestMoves,1000)||(v.wins===0&&(v.bestStars!==0||v.bestMoves!==0)))continue;
  levels[key]={attempts:v.attempts,wins:v.wins,bestStars:v.bestStars,bestMoves:v.bestMoves};
 }
 const wins=Object.values(levels).reduce((n,v)=>n+v.wins,0);
 const streak=integer(raw.streak?.current)&&integer(raw.streak?.best)&&raw.streak.current<=raw.streak.best&&raw.streak.best<=wins?{current:raw.streak.current,best:raw.streak.best}:{current:0,best:0};
 return {version:1,streak,wallet:readLocalWallet(raw.wallet),season:raw.season&&typeof raw.season.id==='string'?readSeason(raw.season,Date.parse(raw.season.id+'-01T00:00:00Z')||0):null,levels,days,loadout:{companion:['scout','warden','sage'].includes(raw.loadout?.companion)?raw.loadout.companion:'scout',relic:['path','water','crown'].includes(raw.loadout?.relic)?raw.loadout.relic:''},receipts:Array.isArray(raw.receipts)?raw.receipts.filter(x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x)).slice(-256):[]};
}
export function recordJourney(raw,result,now=Date.now()){
 const state=readJournal(raw),{id,level,won,stars,movesLeft}=result||{};
 if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||!Number.isInteger(level)||level<1||level>500||typeof won!=='boolean'||!integer(stars,3)||!integer(movesLeft,1000)||(!won&&stars!==0)||state.receipts.includes(id))return state;
 const date=new Date(now);if(!Number.isSafeInteger(now)||!Number.isFinite(date.getTime()))return state;
 const day=date.toISOString().slice(0,10),previous=state.days[day]||{attempts:0,wins:0,stars:0};
 const days=Object.fromEntries(Object.entries({...state.days,[day]:{attempts:Math.min(1000000,previous.attempts+1),wins:Math.min(1000000,previous.wins+Number(won)),stars:Math.min(3000000,previous.stars+stars)}}).sort(([a],[b])=>a.localeCompare(b)).slice(-7));
 const prev=state.levels[level]||{attempts:0,wins:0,bestStars:0,bestMoves:0};
 if(prev.attempts>=1000000)return state;
 let wallet=state.wallet,season=state.season;
 if(result.local===true&&won){
  if(prev.wins===0)wallet={...wallet,coins:Math.min(100000000,wallet.coins+50+movesLeft*5)};
  season=readSeason(season,now);if(!season.levels.includes(level))season={...season,points:season.points+20+stars*10,levels:[...season.levels,level]};
 }
 const current=won?Math.min(1000000,state.streak.current+1):0;
 return {...state,streak:{current,best:Math.max(current,state.streak.best)},wallet,season,days,receipts:[...state.receipts,id].slice(-256),levels:{...state.levels,[level]:{attempts:prev.attempts+1,wins:prev.wins+Number(won),bestStars:Math.max(prev.bestStars,won?stars:0),bestMoves:Math.max(prev.bestMoves,won?movesLeft:0)}}};
}
export function journeySummary(raw){
 const state=readJournal(raw),values=Object.values(state.levels);
 return {currentStreak:state.streak.current,bestStreak:state.streak.best,attempts:values.reduce((n,v)=>n+v.attempts,0),wins:values.reduce((n,v)=>n+v.wins,0),mastered:values.filter(v=>v.bestStars===3).length,bestStars:values.reduce((n,v)=>n+v.bestStars,0)};
}
export const ACHIEVEMENTS=[
 {id:'streak5',ar:'سلسلة الفرسان',en:'Knight’s streak',descAr:'خمسة انتصارات متتالية',descEn:'Win five rounds in a row',metric:'bestStreak',target:5},
 {id:'first',ar:'خطوة ملكية',en:'Royal first step',descAr:'الفوز بمرحلة واحدة',descEn:'Win one level',metric:'wins',target:1},
 {id:'ten',ar:'عزيمة الفارس',en:'Knight’s resolve',descAr:'تحقيق عشرة انتصارات',descEn:'Earn ten victories',metric:'wins',target:10},
 {id:'master',ar:'إتقان ملكي',en:'Royal mastery',descAr:'ثلاث نجوم في خمس مراحل مختلفة',descEn:'Three stars on five different levels',metric:'mastered',target:5},
 {id:'explorer',ar:'رحّالة المملكة',en:'Kingdom explorer',descAr:'إكمال خمسين جولة',descEn:'Finish fifty rounds',metric:'attempts',target:50},
];

// Local rotating goals: calendar-based, not personalized difficulty or paid rewards.
export function dailyJourney(raw,now=Date.now()){
 const date=new Date(now);if(!Number.isFinite(date.getTime()))return null;
 const day=date.toISOString().slice(0,10),index=Math.floor(Date.parse(day)/86400000),stats=readJournal(raw).days[day]||{attempts:0,wins:0,stars:0};
 const tasks=[
  {id:'play',ar:'أكمل جولتين',en:'Complete two rounds',metric:'attempts',target:2},
  {id:'win',ar:'حقق انتصارًا',en:'Earn a victory',metric:'wins',target:1},
  index%2?{id:'stars',ar:'اجمع 5 نجوم بالجولات',en:'Earn 5 round stars',metric:'stars',target:5}:{id:'wins',ar:'حقق 3 انتصارات',en:'Earn 3 victories',metric:'wins',target:3}
 ].map(t=>({...t,value:Math.min(t.target,stats[t.metric]),done:stats[t.metric]>=t.target}));
 return {day,tasks,complete:tasks.every(t=>t.done),resetAt:Date.parse(day)+86400000};
}
