import {watchSocial} from '../cloud/social-live.js';
import {cloudError} from '../cloud/errors.js';
import {community,refreshProfile,getCloudState} from '../cloud/client.js';
import {openAccount} from './account.js';
import {openClanSettings} from './clan-settings.js';
import {el,btn,modal,toast,replaceContent} from './dom.js';
import {db} from './store.js';
import {supabaseMessage} from '../supabase/client.js';
const t=(ar,en)=>db.settings.lang==='en'?en:ar;
const error=e=>toast(cloudError(e,db.settings.lang));
const card=(title,...children)=>el('article',{class:'community-card'},el('strong',{},title),...children);
export function communityBody(mode='clans'){
 const body=el('div',{class:'community-panel'});let tab=mode==='leaders'?'players':'clans',ticket=0,busy=false,searchText='';const owner=getCloudState().user?.uid;
 const act=async(op,data)=>{if(busy)return;busy=true;const controls=[...body.querySelectorAll('button:not(:disabled)')];controls.forEach(b=>b.disabled=true);try{await community(op,data);await refreshProfile();await draw(true);}catch(e){error(e);}finally{busy=false;controls.forEach(b=>{if(b.isConnected)b.disabled=false;});}};
 async function draw(quiet=false){
  const restoreSearch=quiet&&document.activeElement===body.querySelector('input[aria-label="البحث عن لاعب"],input[aria-label="Player search"]');
  const epoch=++ticket,state=getCloudState();
  if(!state.user){replaceContent(body,el('p',{class:'note'},t('سجّل الدخول لإضافة الأصدقاء وإنشاء تحالف أو الانضمام إليه.','Sign in to add friends and create or join an alliance.')),btn(t('تسجيل الدخول','Sign in'),openAccount,'gold'));return;}
  if(!quiet)replaceContent(body,el('p',{},t('جارٍ التحميل…','Loading…')));
  try{
   const [meta,clans,friends]=await Promise.all([community('state'),community('clans'),community('friends')]);if(epoch!==ticket||getCloudState().user?.uid!==owner||!body.isConnected)return;
   const mine=clans.find(c=>c.id===meta.clanId);
   const tabs=el('div',{class:'social-actions'},...['clans','friends','players'].map(k=>btn(({clans:t('التحالفات','Alliances'),friends:t('الأصدقاء','Friends'),players:t('اللاعبون','Players')})[k],()=>{tab=k;draw();},k===tab?'gold small':'blue small')));
   replaceContent(body,tabs);
   if(tab==='clans'){
    body.append(el('div',{class:'social-actions'},btn(t('إنشاء تحالف','Create alliance'),()=>openClanSettings(null,async()=>{await refreshProfile();await draw();}),'gold small', {disabled:!!mine}),btn(t('تحديث','Refresh'),draw,'blue small')));
    if(mine){const members=await community('members',{clanId:mine.id});if(epoch!==ticket||getCloudState().user?.uid!==owner||!body.isConnected)return;
     const leader=mine.leader===state.user.uid;
     body.append(card(`🛡 ${mine.name}`,el('p',{},mine.description),el('small',{},`${mine.members}/50 · ★ ${mine.score}`),
      leader?btn(t('إعدادات التحالف','Alliance settings'),()=>openClanSettings(mine,async()=>{await refreshProfile();await draw();}),'blue small'):null,
      btn(t('مغادرة التحالف','Leave alliance'),()=>confirm(t('مغادرة التحالف؟','Leave alliance?'),()=>act('leaveClan')),'blue small'),
      ...members.map(p=>card(`${p.name} · ${p.role}`,el('small',{},`★ ${p.stars}`),leader&&p.uid!==state.user.uid?el('div',{class:'social-actions'},btn(p.role==='elder'?t('إزالة الترقية','Demote'):t('ترقية إلى كبير','Promote to elder'),()=>act('setRole',{targetUid:p.uid,role:p.role==='elder'?'member':'elder'}),'blue small'),btn(t('نقل القيادة','Transfer leadership'),()=>confirm(t('نقل القيادة لهذا اللاعب؟','Transfer leadership to this player?'),()=>act('transfer',{targetUid:p.uid})),'blue small'),btn(t('طرد','Remove'),()=>confirm(t('طرد العضو؟','Remove member?'),()=>act('kick',{targetUid:p.uid})),'blue small')):null))));
     body.append(btn(t('طلب قلوب من التحالف','Request alliance hearts'),()=>act('requestHelp'),'blue small'));
     const help=await community('helpRequests',{clanId:mine.id});if(epoch!==ticket||getCloudState().user?.uid!==owner||!body.isConnected)return;for(const h of help)body.append(card(`❤ ${h.name} · ${h.helpers.length}/5`,btn(t('إرسال قلب','Send a heart'),()=>act('sendHelp',{clanId:mine.id,helpId:h.id}),'gold small',{disabled:h.uid===state.user.uid||h.helpers.includes(state.user.uid)||h.helpers.length>=5})));
     const requests=await community('joinRequests',{clanId:mine.id});if(epoch!==ticket||getCloudState().user?.uid!==owner||!body.isConnected)return;
     if(leader)for(const p of requests)body.append(card(p.name,btn(t('قبول','Accept'),()=>act('reviewJoin',{clanId:mine.id,targetUid:p.uid,decision:'accepted'}),'gold small'),btn(t('رفض','Decline'),()=>act('reviewJoin',{clanId:mine.id,targetUid:p.uid,decision:'rejected'}),'blue small')));
    }
    for(const c of clans.filter(c=>c.id!==mine?.id))body.append(card(`🛡 ${c.name}`,el('p',{},c.description),el('small',{},`${c.members}/50 · ★ ${c.score} · ${t('المستوى','Level')} ${c.minLevel}`),btn(c.isOpen?t('انضمام','Join'):t('طلب انضمام','Request to join'),()=>act(c.isOpen?'joinClan':'requestJoin',{clanId:c.id}),'gold small',{disabled:!!mine})));
    if(!clans.length)body.append(el('p',{class:'note'},t('لا توجد تحالفات بعد. أنشئ أول تحالف.','No alliances yet. Create the first one.')));
   }else if(tab==='friends'){
    body.append(btn(t('إضافة صديق · بحث بالاسم أو الرقم','Add friend · search by name or ID'),()=>{tab='players';draw();},'gold'));
    if(!friends.length)body.append(el('p',{class:'note'},t('لا توجد صداقات أو طلبات بعد.','No friends or requests yet.')));
    for(const p of friends)body.append(card(p.name,el('small',{dir:'ltr'},`ID ${p.playerId}`),el('small',{},p.status==='accepted'?t('صديق','Friend'):p.receiver===state.user.uid?t('طلب وارد','Incoming request'):t('بانتظار القبول','Request sent')),
     p.status==='pending'&&p.receiver===state.user.uid?btn(t('قبول','Accept'),()=>act('friendAccept',{targetUid:p.uid}),'gold small'):null,
     btn(p.status==='accepted'?t('إزالة الصديق','Remove friend'):t('إلغاء / رفض','Cancel / decline'),()=>act('friendRemove',{targetUid:p.uid}),'blue small'),btn(t('حظر','Block'),()=>confirm(t('حظر هذا اللاعب؟','Block this player?'),()=>act('block',{targetUid:p.uid})),'blue small')));
    const blocks=await community('blocks');if(epoch!==ticket||getCloudState().user?.uid!==owner||!body.isConnected)return;for(const p of blocks)body.append(card(`⛔ ${p.name}`,btn(t('إلغاء الحظر','Unblock'),()=>act('unblock',{targetUid:p.uid}),'blue small')));
   }else{
    const input=el('input',{class:'field',placeholder:t('اسم اللاعب أو الرقم المكون من 7 أرقام','Name or seven-digit player ID'),'aria-label':t('البحث عن لاعب','Player search'),maxlength:24,value:searchText,oninput:e=>{searchText=e.target.value;}}),list=el('div',{class:'community-list'});
    const search=async()=>{try{const rows=await community('players',{search:input.value.trim()});if(!list.isConnected)return;replaceContent(list,...rows.map((p,i)=>card(`${i+1}. ${p.name}`,el('small',{dir:'ltr'},`ID ${p.playerId} · ★ ${p.stars}`),p.uid!==state.user.uid?btn(friends.some(f=>f.uid===p.uid)?(friends.some(f=>f.uid===p.uid&&f.status==='accepted')?t('صديق','Friend'):t('بانتظار القبول','Pending acceptance')):t('إضافة صديق','Add friend'),()=>act('friendRequest',{targetUid:p.uid}),'gold small',{disabled:friends.some(f=>f.uid===p.uid)}):null)));if(!rows.length)list.append(el('p',{},t('لا توجد نتائج','No results')));}catch(e){error(e);}};
    body.append(input,btn(t('بحث','Search'),search,'blue small'),list);if(restoreSearch){input.focus();input.setSelectionRange(input.value.length,input.value.length);}await search();
   }
  }catch(e){if(epoch===ticket)replaceContent(body,el('p',{role:'alert'},supabaseMessage(e,db.settings.lang==='en')),btn(t('إعادة المحاولة','Retry'),draw,'blue'));}
 }
 watchSocial(body,()=>busy?undefined:draw(true),{tables:['ak_friends','ak_help_requests']});draw();return body;
}
function confirm(title,action){const m=modal(title,[btn(t('تأكيد','Confirm'),()=>{m.close();action();},'gold'),btn(t('إلغاء','Cancel'),()=>m.close(),'blue')]);}
