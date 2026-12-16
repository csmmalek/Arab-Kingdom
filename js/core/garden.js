import {EXTRA_REGIONS} from './restoration-regions.js';
// Local restoration progression. Never reads or mutates cloud currency.
export const GARDEN_TASKS=[
 {id:'clear',ar:'تنظيف الحديقة من الحطام والأعشاب',en:'Clear debris and weeds',cost:1},
 {id:'path',ar:'ترميم الممر الحجري',en:'Restore the stone path',cost:1},
 {id:'trees',ar:'زراعة الأشجار الملكية',en:'Plant royal trees',cost:2},
 {id:'fountain',ar:'إصلاح النافورة وتشغيل المياه',en:'Repair the fountain',cost:2},
 {id:'flowers',ar:'زراعة الأزهار وإضاءة الفوانيس',en:'Plant flowers and light lanterns',cost:2},
 {id:'gate',ar:'ترميم بوابة القصر وواجهته',en:'Restore the palace gate and facade',cost:3},
];
export const RESTORATION_TASKS=[...GARDEN_TASKS,...EXTRA_REGIONS.flatMap(r=>r.tasks)];
export const freshGarden=()=>({version:1,stars:0,completed:[],wonLevels:[]});
export function readGarden(raw){
 if(!raw||raw.version!==1||!Number.isSafeInteger(raw.stars)||raw.stars<0||!Array.isArray(raw.completed)||!Array.isArray(raw.wonLevels))return freshGarden();
 const prefix=[];for(const task of RESTORATION_TASKS){if(raw.completed[prefix.length]!==task.id)break;prefix.push(task.id);}
 const wonLevels=[...new Set(raw.wonLevels.filter(n=>Number.isInteger(n)&&n>=1&&n<=500))];
 const spent=RESTORATION_TASKS.slice(0,prefix.length).reduce((s,t)=>s+t.cost,0);
 // Reject inconsistent currency rather than granting stars during recovery.
 if(spent+raw.stars!==wonLevels.length)return freshGarden();
 return {version:1,stars:raw.stars,completed:prefix,wonLevels};
}
export function gardenWin(state,level){
 const s=readGarden(state);
 if(!Number.isInteger(level)||level<1||level>500||s.wonLevels.includes(level))return s;
 return {...s,stars:s.stars+1,wonLevels:[...s.wonLevels,level]};
}
export function buildGarden(state,taskId){
 const s=readGarden(state),task=RESTORATION_TASKS[s.completed.length];
 if(!task||task.id!==taskId)return {status:'order',state:s};
 if(s.stars<task.cost)return {status:'funds',state:s};
 return {status:'ok',state:{...s,stars:s.stars-task.cost,completed:[...s.completed,task.id]}};
}
