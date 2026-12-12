// A local expedition loadout built from existing journal/garden progress. No wallet or server grants.
import {journeySummary,readJournal} from './journal.js';
import {readGarden} from './garden.js';
export const COMPANIONS=[
 {id:'scout',ar:'قمر · دليل الرحلة',en:'Qamar · Trail guide',avatar:1,wins:0,mastered:0,color:'#9cdeff'},
 {id:'warden',ar:'شاهين · حارس الرمال',en:'Shaheen · Sand warden',avatar:2,wins:10,mastered:0,color:'#ffe0a0'},
 {id:'sage',ar:'نورا · حكيمة الغابة',en:'Noura · Grove sage',avatar:4,wins:0,mastered:5,color:'#b4efbc'},
];
export const RELICS=[
 {id:'path',ar:'ختم الطريق',en:'Wayfarer seal',stage:2,color:'#b7e9ff',symbol:'✧'},
 {id:'water',ar:'لؤلؤة النافورة',en:'Fountain pearl',stage:4,color:'#8dedd8',symbol:'◈'},
 {id:'crown',ar:'تاج القصر',en:'Palace crown',stage:6,color:'#ffe095',symbol:'♛'},
];
export function expeditionState(journal,garden){
 const j=readJournal(journal),summary=journeySummary(j),stage=readGarden(garden).completed.length;
 const companions=COMPANIONS.map(c=>({...c,unlocked:summary.wins>=c.wins&&summary.mastered>=c.mastered}));
 const relics=RELICS.map(r=>({...r,unlocked:stage>=r.stage}));
 return {companions,relics,stage,summary,companion:companions.find(c=>c.id===j.loadout.companion&&c.unlocked)||companions[0],relic:relics.find(r=>r.id===j.loadout.relic&&r.unlocked)||null};
}
export function equipExpedition(journal,garden,kind,id){
 const state=readJournal(journal),available=expeditionState(state,garden);
 if(!['companion','relic'].includes(kind))return {ok:false,state};
 if(kind==='relic'&&id==='')return {ok:true,state:{...state,loadout:{...state.loadout,relic:''}}};
 const items=kind==='companion'?available.companions:available.relics;
 if(!items.some(item=>item.id===id&&item.unlocked))return {ok:false,state};
 return {ok:true,state:{...state,loadout:{...state.loadout,[kind]:id}}};
}
