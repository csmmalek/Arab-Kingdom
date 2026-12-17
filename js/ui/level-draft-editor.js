import {COLORS,SPECIALS} from '../core/defs.js';
import {ROYAL_OBSTACLES} from '../core/royal-obstacles.js';
import {generateLevel} from '../core/levels.js';
import {draftFromLevel,draftLevel,readLevelDraft,createDraftHistory,loadLevelDraft,saveLevelDraft} from '../core/level-draft.js';
import {getCloudState} from '../cloud/client.js';
import {layoutAdmin} from '../cloud/layout-admin.js';
import {createAdminIntent} from '../core/admin-intent.js';
import {obstacleLook} from './obstacle-art.js';
import {el,btn,img,modal,replaceContent,closeAll} from './dom.js';
import {db} from './store.js';

// Owner-authorized authoring UI. Drafts and previews never call a reward RPC.
export function openLevelDraftEditor({level=1}={}){
 const en=db.settings.lang==='en',t=(ar,e)=>en?e:ar,owner=getCloudState().user?.uid;
 const body=el('div',{class:'level-draft-editor'}),dialog=modal(t('محرر تخطيط المراحل · مسودات','Level layout editor · drafts'),body,{closable:false});
 let history,brush='empty',selected=0,dirty=false,epoch=0,publishing=false,publishedState=null;
 const service=createAdminIntent({storage:localStorage,getOwner:()=>getCloudState().user?.uid,call:layoutAdmin,keyPrefix:'arab-kingdom-layout-admin-intent-v1:'});
 const current=()=>dialog.root.isConnected&&owner&&getCloudState().user?.uid===owner;
 const names={empty:t('خلية عادية','Ordinary cell'),void:t('خارج اللوحة','Outside board'),...Object.fromEntries(Object.entries(ROYAL_OBSTACLES).map(([k,v])=>[k,en?v.en:v.ar])),...Object.fromEntries(SPECIALS.map(v=>[v,v]))};
 const error=e=>e.code==='40001'?t('تغيرت النسخة المنشورة؛ حدّث حالة النشر وراجعها قبل المحاولة.','Published revision changed; refresh publication state and review before retrying.'):({DRAFT_FORMAT:t('صيغة المسودة غير صحيحة.','Invalid draft format.'),DRAFT_GOAL:t('اختر هدف قطع صالحًا من الألوان المحددة.','Choose a valid goal from the selected colors.'),DRAFT_GOAL_LIMIT:t('يلزم هدف واحد إلى أربعة؛ أنواع العوائق أهداف تلقائية.','Use one to four goals; obstacle types create goals automatically.'),DRAFT_PLAYABLE:t('يلزم 16 خلية قطع على الأقل.','At least 16 piece cells are required.'),DRAFT_WORK_AREA:t('اترك مساحة عادية خالية من العوائق 2×3 أو 3×2 لبدء المطابقات.','Leave an unobstructed 2×3 or 3×2 matching area.'),DRAFT_OWNER:t('المسودة تخص حسابًا آخر.','This draft belongs to another account.'),DRAFT_STORAGE:t('المسودة المحفوظة تالفة؛ لم تُستبدل.','Saved draft is corrupt; it was not overwritten.')})[e?.message]||t('تعذر إتمام العملية؛ لم يُعلن نجاح الحفظ.','Operation failed; save was not confirmed.');
 const status=el('p',{role:'status','aria-live':'polite'});
 const announce=text=>{status.textContent=text;};
 function commit(next){if(publishing)return;history.change(next);dirty=true;render();}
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
  replaceContent(body,el('p',{},t('الرسم والحفظ والاختبار مسودات محلية بلا مكافآت. النشر خطوة منفصلة مؤكدة للجولات الجديدة فقط؛ لا يعيد كتابة جولة قائمة.','Painting, saving and testing are local drafts without rewards. Publishing is a separate confirmed step for new rounds only; it never rewrites an existing round.')),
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
   publicationControls(d),
   btn(t('استبدال المسودة بأصل المرحلة','Replace draft with default level'),()=>guard(()=>{history=createDraftHistory(draftFromLevel(generateLevel(history.value.level,undefined,2)));dirty=true;render();}),'blue small'),status);
 }
 function publicationControls(d){
  const panel=el('section',{class:'gui-section'},el('h3',{},t('النشر السحابي للتخطيط','Cloud layout publication'))),known=publishedState?.level===d.level;
  const reason=el('input',{class:'field',maxlength:160,'aria-label':t('سبب نشر التخطيط','Layout publication reason')});
  panel.append(el('p',{},known?`${t('النسخة المنشورة','Published revision')}: ${publishedState.revision} · ${publishedState.layout?t('تخطيط مخصص','Custom layout'):t('الشكل الأصلي','Default shape')}`:t('حدّث حالة النشر لهذه المرحلة أولًا.','Refresh publication state for this level first.')),el('p',{},t('فحص الخادم بنيوي، وليس ضمانًا لإمكانية الفوز أو جودة الصعوبة. النسخ القديمة من اللعبة لا تتلقى هذا التخطيط.','Server validation is structural, not proof of winnability or difficulty quality. Older game clients never receive this layout.')),el('label',{},t('سبب النشر · 3 أحرف على الأقل','Publication reason · at least 3 characters'),reason));
  panel.append(btn(t('تحديث حالة النشر دون تغيير المسودة','Refresh publication without replacing draft'),async()=>{if(publishing)return;try{await refreshPublication();if(current())render();}catch(e){if(current())announce(error(e));}},'blue small'));
  async function confirm(reset){
   if(!current()||publishing||!known)return;try{
    if(service.pending(owner)){announce(t('أكد الطلب المحفوظ أولًا.','Resolve the saved request first.'));return;}
    if(reason.value.trim().length<3){announce(t('أدخل سبب النشر.','Enter the publication reason.'));return;}
    const layout=reset?null:readLevelDraft(history.value);if(!reset&&!save())return;
    const payload={id:crypto.randomUUID(),level:d.level,revision:publishedState.revision,layout,reason:reason.value.trim()};
    const summary=reset?t('استعادة الشكل الأصلي للجولات الجديدة، مع إبقاء ضبط الحركات المنفصل والمسودة المحلية.','Restore default shape for new rounds; separate move tuning and the local draft remain.'):t(`نشر المرحلة ${d.level} بـ${layout.moves} حركة للجولات الجديدة فقط.`,`Publish level ${d.level} with ${layout.moves} moves for new rounds only.`);
    const question=modal(t('تأكيد نشر التخطيط؟','Confirm layout publication?'),[el('p',{},summary),btn(t('تأكيد النشر السحابي للتخطيط','Confirm cloud layout publication'),()=>{if(!current()||publishing)return;question.close();sendPublication(payload);},'gold')]);
   }catch(e){announce(error(e));}
  }
  panel.append(btn(t('نشر التخطيط للجولات الجديدة','Publish layout for new rounds'),()=>confirm(false),'gold',{disabled:!known}),btn(t('استعادة الشكل الأصلي على الخادم','Restore default shape on server'),()=>confirm(true),'blue',{disabled:!known}));
  const pending=service.pending(owner);if(pending)panel.prepend(el('p',{},`${t('طلب ينتظر التأكيد للمرحلة','Publication awaiting confirmation for level')} ${pending.payload.level}`),btn(t('إعادة تأكيد نفس نشر التخطيط','Retry same layout publication'),()=>sendPublication(pending.payload,true),'gold'));
  return panel;
 }
 async function refreshPublication(){const n=history.value.level,state=await layoutAdmin('state',{level:n});if(current()&&history.value.level===n)publishedState=state;}
 async function sendPublication(payload,retry=false){
  if(!current()||publishing)return;publishing=true;for(const control of body.querySelectorAll('button,input,select'))control.disabled=true;
  let confirmed=false;try{if(retry)await service.retry(owner);else await service.send(owner,'save',payload);confirmed=true;if(!current())return;await refreshPublication();announce(t('نُشر التخطيط وسُجلت العملية؛ الجولات القائمة لم تتغير.','Layout published and audited; existing rounds were not changed.'));}
  catch(e){if(current())announce(confirmed?t('أكد الخادم النشر، لكن تعذر تحديث الحالة؛ حدّثها قبل نشر آخر.','Server confirmed publication, but refreshing state failed; refresh before publishing again.'):error(e));}
  finally{publishing=false;if(current())render();}
 }
 function guard(action){if(!current())return;if(publishing){announce(t('انتظر تأكيد النشر الحالي.','Wait for the current publication response.'));return;}if(!dirty){action();return;}const confirm=modal(t('التخلي عن التغييرات غير المحفوظة؟','Discard unsaved changes?'),[el('p',{},t('المسودة المحفوظة لا تُحذف.','The saved draft will not be deleted.')),btn(t('التخلي والمتابعة','Discard and continue'),()=>{confirm.close();if(current())action();},'gold')]);}
 function save(){if(!current()||publishing)return false;try{saveLevelDraft(localStorage,owner,history.value);dirty=false;announce(t('حُفظت مسودة محلية فقط؛ لم تُنشر ولم تمنح مكافأة.','Local draft saved; not published and no reward granted.'));return true;}catch(e){announce(error(e));return false;}}
 async function preview(){if(!current()||publishing)return;try{const data=draftLevel(history.value);if(!save())return;const [{Game},{startLevel},{go}]=await Promise.all([import('../core/engine.js'),import('./game-view.js'),import('./screens.js')]);if(!current())return;const draft=history.value;const launch=()=>{closeAll();document.getElementById('stage').replaceChildren(startLevel(draft.level,{test:true,free:true,sandboxGame:new Game(data,12345),onExit:next=>{if(next&&getCloudState().user?.uid===owner)launch();else{go('home');if(getCloudState().user?.uid===owner)openLevelDraftEditor({level:draft.level});}}}));};launch();}catch(e){if(current())announce(error(e));}}
 async function load(n){const token=++epoch;replaceContent(body,el('p',{},t('جارٍ التحقق من صلاحية المالك…','Checking owner permission…')));try{const state=await layoutAdmin('state',{level:n});if(!current()||token!==epoch)return;const saved=loadLevelDraft(localStorage,owner,n);publishedState=state;const base=generateLevel(n,state.moves===null||state.moves===undefined?undefined:{moves:state.moves},2);history=createDraftHistory(saved||state.layout||draftFromLevel(base));level=n;dirty=false;announce('');render();}catch(e){if(current()&&token===epoch)replaceContent(body,el('p',{role:'alert'},error(e)),btn(t('إعادة المحاولة','Retry'),()=>load(n),'blue'));}}
 dialog.root.querySelector('.dialog-title').append(btn(t('إغلاق','Close'),()=>{if(!current())dialog.close();else guard(()=>dialog.close());},'close',{'aria-label':t('إغلاق المحرر','Close editor')}));
 if(!owner){body.append(el('p',{},t('سجّل دخول المالك لفتح المحرر.','Sign in as an owner to open the editor.')));return dialog;}
 const changed=()=>{if(getCloudState().user?.uid!==owner)dialog.close();};document.addEventListener('supabase:auth',changed);const observer=new MutationObserver(()=>{if(!dialog.root.isConnected){document.removeEventListener('supabase:auth',changed);observer.disconnect();}});observer.observe(document.body,{childList:true,subtree:true});load(level);return dialog;
}
