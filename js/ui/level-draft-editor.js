import {COLORS,SPECIALS} from '../core/defs.js';
import {ROYAL_OBSTACLES} from '../core/royal-obstacles.js';
import {generateLevel} from '../core/levels.js';
import {draftFromLevel,draftLevel,readLevelDraft,createDraftHistory,loadLevelDraft,saveLevelDraft} from '../core/level-draft.js';
import {getCloudState} from '../cloud/client.js';
import {levelAdmin} from '../cloud/level-admin.js';
import {obstacleLook} from './obstacle-art.js';
import {el,btn,img,modal,replaceContent,closeAll} from './dom.js';
import {db} from './store.js';

// Owner-authorized authoring UI. Drafts and previews never call a reward RPC.
export function openLevelDraftEditor({level=1}={}){
 const en=db.settings.lang==='en',t=(ar,e)=>en?e:ar,owner=getCloudState().user?.uid;
 const body=el('div',{class:'level-draft-editor'}),dialog=modal(t('محرر تخطيط المراحل · مسودات','Level layout editor · drafts'),body,{closable:false});
 let history,brush='empty',selected=0,dirty=false,epoch=0;
 const current=()=>dialog.root.isConnected&&owner&&getCloudState().user?.uid===owner;
 const names={empty:t('خلية عادية','Ordinary cell'),void:t('خارج اللوحة','Outside board'),...Object.fromEntries(Object.entries(ROYAL_OBSTACLES).map(([k,v])=>[k,en?v.en:v.ar])),...Object.fromEntries(SPECIALS.map(v=>[v,v]))};
 const error=e=>({DRAFT_FORMAT:t('صيغة المسودة غير صحيحة.','Invalid draft format.'),DRAFT_GOAL:t('اختر هدف قطع صالحًا من الألوان المحددة.','Choose a valid goal from the selected colors.'),DRAFT_GOAL_LIMIT:t('يلزم هدف واحد إلى أربعة؛ أنواع العوائق أهداف تلقائية.','Use one to four goals; obstacle types create goals automatically.'),DRAFT_PLAYABLE:t('يلزم 16 خلية قطع على الأقل.','At least 16 piece cells are required.'),DRAFT_WORK_AREA:t('اترك مساحة عادية خالية من العوائق 2×3 أو 3×2 لبدء المطابقات.','Leave an unobstructed 2×3 or 3×2 matching area.'),DRAFT_OWNER:t('المسودة تخص حسابًا آخر.','This draft belongs to another account.'),DRAFT_STORAGE:t('المسودة المحفوظة تالفة؛ لم تُستبدل.','Saved draft is corrupt; it was not overwritten.')})[e?.message]||t('تعذر إتمام العملية؛ لم يُعلن نجاح الحفظ.','Operation failed; save was not confirmed.');
 const status=el('p',{role:'status','aria-live':'polite'});
 const announce=text=>{status.textContent=text;};
 function commit(next){history.change(next);dirty=true;render();}
 function render(){
  if(!current()||!history)return;const d=history.value;
  const number=el('input',{class:'field',type:'number',min:1,max:500,value:d.level,'aria-label':t('مرحلة المسودة','Draft level')}),moves=el('input',{class:'field',type:'number',min:8,max:45,value:d.moves,'aria-label':t('حركات المسودة','Draft moves')}),colors=el('select',{'aria-label':t('ألوان المسودة','Draft colors')},...[4,5].map(n=>el('option',{value:n,selected:d.colorCount===n},String(n))));
  const palette=el('select',{'aria-label':t('فرشاة الخلايا','Cell brush')},...Object.keys(names).map(value=>el('option',{value,selected:brush===value},names[value])));
  palette.addEventListener('change',()=>{brush=palette.value;});
  moves.addEventListener('change',()=>{const value=Number(moves.value);if(!Number.isInteger(value)||value<8||value>45){announce(t('الحركات من 8 إلى 45.','Moves must be 8–45.'));return;}commit({...d,moves:value});});
  colors.addEventListener('change',()=>{const n=Number(colors.value);if(d.gemGoals.some(g=>COLORS.indexOf(g.type)>=n)){announce(t('احذف هدف اللون الخامس قبل تقليل الألوان.','Remove the fifth-color goal before reducing colors.'));colors.value=d.colorCount;return;}commit({...d,colorCount:n});});
  const board=el('div',{class:'level-draft-grid',role:'group','aria-label':t('شبكة التخطيط 8 في 8','Layout grid 8 by 8'),dir:'ltr'});
  d.cells.forEach((value,i)=>{
   const label=`${Math.floor(i/8)+1}, ${i%8+1}: ${names[value]}`;
   const cell=el('button',{type:'button',class:`level-draft-cell${value==='void'?' is-void':''}`,'data-cell':i,'data-value':value,'aria-label':label,'aria-pressed':i===selected,tabindex:i===selected?0:-1},value==='void'?el('span',{},'—'):ROYAL_OBSTACLES[value]?img(obstacleLook(value),'',names[value]):SPECIALS.includes(value)?el('span',{},value):el('span',{},`${Math.floor(i/8)+1}·${i%8+1}`));
   cell.addEventListener('click',()=>{selected=i;const next=history.value;if(next.cells[i]!==brush){next.cells[i]=brush;commit(next);body.querySelector(`[data-cell="${i}"]`)?.focus();}});
   cell.addEventListener('keydown',event=>{const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[event.key];if(step===undefined)return;event.preventDefault();const r=Math.floor(i/8),c=i%8;selected=step===-1?r*8+(c+7)%8:step===1?r*8+(c+1)%8:(i+step+64)%64;for(const button of board.children){button.tabIndex=Number(button.dataset.cell)===selected?0:-1;button.setAttribute('aria-pressed',String(Number(button.dataset.cell)===selected));}board.children[selected].focus();});board.append(cell);
  });
  const gemRows=el('div');
  d.gemGoals.forEach((goal,index)=>{const gemType=el('select',{'aria-label':`${t('نوع هدف القطع','Piece goal type')} ${index+1}`},...COLORS.slice(0,d.colorCount).map(value=>el('option',{value,selected:goal.type===value},value))),gemCount=el('input',{class:'field',type:'number',min:1,max:300,value:goal.count,'aria-label':`${t('عدد هدف القطع','Piece goal count')} ${index+1}`});
   const apply=()=>{const count=Number(gemCount.value);if(!Number.isInteger(count)||count<1||count>300||d.gemGoals.some((g,i)=>i!==index&&g.type===gemType.value)){announce(error(Error('DRAFT_GOAL')));return;}const next=history.value;next.gemGoals[index]={type:gemType.value,count};commit(next);};gemType.addEventListener('change',apply);gemCount.addEventListener('change',apply);gemRows.append(el('div',{class:'social-actions'},gemType,gemCount,btn(t('حذف الهدف','Remove goal'),()=>{const next=history.value;next.gemGoals.splice(index,1);commit(next);},'blue small')));});
  gemRows.append(btn(t('إضافة هدف قطع','Add piece goal'),()=>{const next=history.value,type=COLORS.slice(0,next.colorCount).find(c=>!next.gemGoals.some(g=>g.type===c));if(!type||next.gemGoals.length>=4){announce(error(Error('DRAFT_GOAL_LIMIT')));return;}next.gemGoals.push({type,count:18});commit(next);},'blue small'));
  replaceContent(body,el('p',{},t('رسم وتراجع وحفظ واستيراد واختبار محلي بلا مكافآت. هذه مسودة وليست مرحلة منشورة؛ نشر التخطيط السحابي غير مفعّل حتى يكتمل تحقق الخادم.','Paint, undo, save, import and test locally without rewards. This is a draft, not a published level; cloud layout publication is disabled until server validation is complete.')),
   el('div',{class:'social-actions'},number,btn(t('فتح مسودة مرحلة','Open level draft'),()=>{const n=Number(number.value);if(!Number.isInteger(n)||n<1||n>500)return;guard(()=>load(n));},'blue small')),
   el('div',{class:'social-actions'},el('label',{},t('الحركات','Moves'),moves),el('label',{},t('الألوان','Colors'),colors)),
   el('label',{},t('اختر الفرشاة ثم اضغط الخلايا؛ الأسهم للتنقل وEnter للرسم.','Choose brush, then paint cells; arrows navigate, Enter paints.'),palette),board,
   el('div',{class:'social-actions'},btn(t('تراجع','Undo'),()=>{history.undo();dirty=true;render();},'blue small',{disabled:!history.canUndo}),btn(t('إعادة','Redo'),()=>{history.redo();dirty=true;render();},'blue small',{disabled:!history.canRedo})),
   gemRows,
   btn(t('فحص التخطيط والأهداف','Validate layout and goals'),()=>{try{const l=draftLevel(history.value);announce(t(`فحص بنيوي ناجح: ${64-l.voids.length} خلية، ${l.goals.length} أهداف. لا يثبت إمكانية الفوز.`,`Structural checks passed: ${64-l.voids.length} cells, ${l.goals.length} goals. This does not prove winnability.`));}catch(e){announce(error(e));}},'blue'),
   btn(t('حفظ المسودة على هذا الجهاز','Save draft on this device'),save,'gold'),
   btn(t('حفظ واختبار دون مكافآت','Save and test without rewards'),preview,'blue'),
   btn(t('تصدير المسودة','Export draft'),()=>{try{const raw=readLevelDraft(history.value,{structural:false}),url=URL.createObjectURL(new Blob([JSON.stringify(raw,null,2)],{type:'application/json'})),link=el('a',{href:url,download:`arab-kingdom-level-${raw.level}-draft.json`});link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){announce(error(e));}},'blue small'),
   el('label',{},t('استيراد ملف مسودة · حتى 64 كيلوبايت','Import draft file · up to 64 KB'),el('input',{type:'file',accept:'.json,application/json','aria-label':t('استيراد مسودة','Import draft'),onchange:async event=>{const file=event.currentTarget.files?.[0];if(!file)return;try{if(file.size>65536)throw Error('DRAFT_FORMAT');const next=readLevelDraft(JSON.parse(await file.text()),{structural:false});if(current())guard(()=>{history=createDraftHistory(next);level=next.level;dirty=true;render();});}catch(e){if(current())announce(error(e));}}})),
   btn(t('استبدال المسودة بأصل المرحلة','Replace draft with default level'),()=>guard(()=>{history=createDraftHistory(draftFromLevel(generateLevel(history.value.level,undefined,2)));dirty=true;render();}),'blue small'),status);
 }
 function guard(action){if(!current())return;if(!dirty){action();return;}const confirm=modal(t('التخلي عن التغييرات غير المحفوظة؟','Discard unsaved changes?'),[el('p',{},t('المسودة المحفوظة لا تُحذف.','The saved draft will not be deleted.')),btn(t('التخلي والمتابعة','Discard and continue'),()=>{confirm.close();if(current())action();},'gold')]);}
 function save(){if(!current())return false;try{saveLevelDraft(localStorage,owner,history.value);dirty=false;announce(t('حُفظت مسودة محلية فقط؛ لم تُنشر ولم تمنح مكافأة.','Local draft saved; not published and no reward granted.'));return true;}catch(e){announce(error(e));return false;}}
 async function preview(){if(!current())return;try{const data=draftLevel(history.value);if(!save())return;const [{Game},{startLevel},{go}]=await Promise.all([import('../core/engine.js'),import('./game-view.js'),import('./screens.js')]);if(!current())return;const draft=history.value;const launch=()=>{closeAll();document.getElementById('stage').replaceChildren(startLevel(draft.level,{test:true,free:true,sandboxGame:new Game(data,12345),onExit:next=>{if(next&&getCloudState().user?.uid===owner)launch();else{go('home');if(getCloudState().user?.uid===owner)openLevelDraftEditor({level:draft.level});}}}));};launch();}catch(e){if(current())announce(error(e));}}
 async function load(n){const token=++epoch;replaceContent(body,el('p',{},t('جارٍ التحقق من صلاحية المالك…','Checking owner permission…')));try{await levelAdmin('state',{level:n});if(!current()||token!==epoch)return;const saved=loadLevelDraft(localStorage,owner,n);history=createDraftHistory(saved||draftFromLevel(generateLevel(n,undefined,2)));level=n;dirty=false;announce('');render();}catch(e){if(current()&&token===epoch)replaceContent(body,el('p',{role:'alert'},error(e)),btn(t('إعادة المحاولة','Retry'),()=>load(n),'blue'));}}
 dialog.root.querySelector('.dialog-title').append(btn(t('إغلاق','Close'),()=>{if(!current())dialog.close();else guard(()=>dialog.close());},'close',{'aria-label':t('إغلاق المحرر','Close editor')}));
 if(!owner){body.append(el('p',{},t('سجّل دخول المالك لفتح المحرر.','Sign in as an owner to open the editor.')));return dialog;}
 const changed=()=>{if(getCloudState().user?.uid!==owner)dialog.close();};document.addEventListener('supabase:auth',changed);const observer=new MutationObserver(()=>{if(!dialog.root.isConnected){document.removeEventListener('supabase:auth',changed);observer.disconnect();}});observer.observe(document.body,{childList:true,subtree:true});load(level);return dialog;
}
