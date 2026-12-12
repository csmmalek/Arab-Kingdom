// Device-only statistics. Never a cloud reward proof or a wallet.
const integer=(v,max=1000000)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
export const freshJournal=()=>({version:1,levels:{},receipts:[]});
export function readJournal(raw){
 if(raw?.version!==1||!raw.levels||typeof raw.levels!=='object'||Array.isArray(raw.levels))return freshJournal();
 const levels={};
 for(const [key,v] of Object.entries(raw.levels).slice(0,500)){
  const n=Number(key);
  if(!Number.isInteger(n)||n<1||n>500||String(n)!==key||!v||!integer(v.attempts)||!integer(v.wins)||v.wins>v.attempts||!integer(v.bestStars,3)||!integer(v.bestMoves,1000)||(v.wins===0&&(v.bestStars!==0||v.bestMoves!==0)))continue;
  levels[key]={attempts:v.attempts,wins:v.wins,bestStars:v.bestStars,bestMoves:v.bestMoves};
 }
 return {version:1,levels,receipts:Array.isArray(raw.receipts)?raw.receipts.filter(x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x)).slice(-256):[]};
}
export function recordJourney(raw,result){
 const state=readJournal(raw),{id,level,won,stars,movesLeft}=result||{};
 if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||!Number.isInteger(level)||level<1||level>500||typeof won!=='boolean'||!integer(stars,3)||!integer(movesLeft,1000)||(!won&&stars!==0)||state.receipts.includes(id))return state;
 const prev=state.levels[level]||{attempts:0,wins:0,bestStars:0,bestMoves:0};
 if(prev.attempts>=1000000)return state;
 return {...state,receipts:[...state.receipts,id].slice(-256),levels:{...state.levels,[level]:{attempts:prev.attempts+1,wins:prev.wins+Number(won),bestStars:Math.max(prev.bestStars,won?stars:0),bestMoves:Math.max(prev.bestMoves,won?movesLeft:0)}}};
}
export function journeySummary(raw){
 const state=readJournal(raw),values=Object.values(state.levels);
 return {attempts:values.reduce((n,v)=>n+v.attempts,0),wins:values.reduce((n,v)=>n+v.wins,0),mastered:values.filter(v=>v.bestStars===3).length,bestStars:values.reduce((n,v)=>n+v.bestStars,0)};
}
export const ACHIEVEMENTS=[
 {id:'first',ar:'خطوة ملكية',en:'Royal first step',descAr:'الفوز بمرحلة واحدة',descEn:'Win one level',metric:'wins',target:1},
 {id:'ten',ar:'عزيمة الفارس',en:'Knight’s resolve',descAr:'تحقيق عشرة انتصارات',descEn:'Earn ten victories',metric:'wins',target:10},
 {id:'master',ar:'إتقان ملكي',en:'Royal mastery',descAr:'ثلاث نجوم في خمس مراحل مختلفة',descEn:'Three stars on five different levels',metric:'mastered',target:5},
 {id:'explorer',ar:'رحّالة المملكة',en:'Kingdom explorer',descAr:'إكمال خمسين جولة',descEn:'Finish fifty rounds',metric:'attempts',target:50},
];
