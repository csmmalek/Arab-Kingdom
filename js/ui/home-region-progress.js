import {el,img,btn} from './dom.js';
import {loadLocalGarden,openGarden} from './garden.js';
import {GARDEN_TASKS} from '../core/garden.js';
import {db} from './store.js';
// A real read-only view of existing restoration state, not an invented event.
export function homeRegionProgress(onPlay){
 const en=db.settings.lang==='en';
 const count=el('strong',{dir:'ltr'}),fill=el('i'),label=el('span',{class:'home-region-label'}),track=el('span',{class:'home-region-track',role:'progressbar','aria-valuemin':'0','aria-valuemax':String(GARDEN_TASKS.length)},fill,count);
 const refresh=()=>{const state=loadLocalGarden(),done=state.completed.length;count.textContent=`${done} / ${GARDEN_TASKS.length}`;fill.style.width=`${done/GARDEN_TASKS.length*100}%`;track.setAttribute('aria-valuenow',String(done));track.setAttribute('aria-label',en?'Local palace restoration':'ترميم القصر المحلي');label.textContent=en?'Palace garden · local progress':'حديقة القصر · تقدم محلي';};
 const root=btn([img('ui_icons/garden-tree.svg','',''),el('span',{class:'home-region-copy'},label,track),img('ui_icons/gift','','')],()=>openGarden(onPlay,{onClose:refresh}),'home-region-progress',{'aria-label':en?'Palace garden restoration progress':'تقدم ترميم حديقة القصر'});
 refresh();return root;
}
