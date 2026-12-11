import {el,btn,modal,toast} from './dom.js';
import {db} from './store.js';
import {createClan,updateClanSettings} from '../firebase/clans.js';
import {friendlyFirebaseError} from '../firebase/errors.js';
export const CLAN_BADGES=['🛡','🦁','👑','❄','⚔','🔥'];
export function openClanSettings(clan=null,onSaved=()=>{}) {
 const en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar;
 const name=el('input',{class:'field',value:clan?.name||'',maxlength:32,required:true,'aria-label':txt('اسم التحالف','Clan name')});
 const description=el('textarea',{class:'field',rows:3,maxlength:200,'aria-label':txt('الوصف','Description')},clan?.description||'');
 const minLevel=el('input',{class:'field',type:'number',min:1,max:500,step:1,value:clan?.minLevel||1,'aria-label':txt('المستوى المطلوب','Required level')});
 const badge=el('select',{class:'field','aria-label':txt('الشعار','Badge')},CLAN_BADGES.map((icon,i)=>el('option',{value:i,selected:i===(clan?.badge||0)},icon)));
 const access=el('select',{class:'field','aria-label':txt('الانضمام','Joining')},el('option',{value:'open',selected:clan?.isOpen!==false},txt('مفتوح','Open')),el('option',{value:'closed',selected:clan?.isOpen===false},txt('مغلق — لا يقبل أعضاء جدد','Closed — no new members')));
 const status=el('p',{role:'status',class:'note'});let busy=false;
 const submit=btn(txt('حفظ','Save'),async()=>{
  if(busy||!m.root.isConnected)return;
  const payload={name:name.value.trim(),description:description.value.trim(),minLevel:Number(minLevel.value),badge:Number(badge.value),isOpen:access.value==='open'};
  if(payload.name.length<3||payload.name.length>32||!Number.isInteger(payload.minLevel)||payload.minLevel<1||payload.minLevel>500){status.textContent=txt('الاسم 3–32 حرفًا والمستوى من 1 إلى 500.','Name must be 3–32 characters; level 1–500.');return;}
  busy=true;submit.disabled=true;
  try{if(clan?.id)await updateClanSettings({clanId:clan.id,...payload});else await createClan(payload);m.close();await onSaved();toast(txt('تم الحفظ على السيرفر','Saved on server'));}
  catch(error){status.textContent=friendlyFirebaseError(error,en?'en':'ar');}
  finally{busy=false;submit.disabled=false;}
 },'gold');
 const field=(label,node)=>el('label',{class:'clan-setting-field'},el('span',{},label),node);
 const m=modal(clan?.id?txt('إعدادات التحالف','Clan settings'):txt('إنشاء تحالف','Create clan'),[
  field(txt('الاسم','Name'),name),field(txt('الوصف','Description'),description),field(txt('الشعار','Badge'),badge),field(txt('نوع الانضمام','Joining'),access),field(txt('المستوى المطلوب','Required level'),minLevel),
  el('p',{class:'note'},txt('تعديل الإعدادات للقائد فقط. الإغلاق لا يطرد الأعضاء الحاليين.','Only the leader can edit settings. Closing does not remove existing members.')),status,submit]);
 return m;
}
