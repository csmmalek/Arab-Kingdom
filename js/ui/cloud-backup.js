import {writeLinkedItem} from '../core/guest-link.js';
import {community,getCloudState} from '../cloud/client.js';
import {journeyOwner,loadJournal,saveJournalSelection} from './journal.js';
import {loadLocalGarden} from './garden.js';
import {readGarden} from '../core/garden.js';
import {el,btn,modal,toast} from './dom.js';
import {db} from './store.js';
import {supabaseMessage} from '../supabase/client.js';
export function openCloudBackup(){
 const en=db.settings.lang==='en',t=(ar,english)=>en?english:ar,owner=journeyOwner(),uid=getCloudState().user?.uid,status=el('p',{role:'status',class:'note'});let busy=false;
 const run=async fn=>{if(busy)return;busy=true;try{if(getCloudState().user?.uid!==uid||journeyOwner()!==owner||!uid)throw Error('ACCOUNT_CHANGED');await fn();}catch(e){status.textContent=e.code==='40001'?t('تغيرت النسخة على جهاز آخر؛ أعد المحاولة.','Backup changed on another device; try again.'):supabaseMessage(e,en);}finally{busy=false;}};
 const root=modal(t('حفظ واستعادة الرحلة','Journey backup and restore'),[
 el('p',{class:'note'},t('نسخة حسابك تشمل المراحل والحديقة والعملات المحلية فقط. لا تغيّر الرصيد المدفوع أو تمنح نقاط ترتيب سحابي. الاستعادة تستبدل الرحلة الحالية.','Your account backup includes levels, garden and device-local coins only. It cannot change paid balances or cloud rankings. Restore replaces the current journey.')),
 btn(t('حفظ نسخة في حسابي','Save to my account'),()=>run(async()=>{const old=await community('backupGet');const m=modal(t('تأكيد حفظ النسخة الحالية؟','Save current journey?'),[btn(t('حفظ','Save'),async()=>{m.close();await run(async()=>{await community('backupPut',{revision:old.revision,data:{version:1,journal:loadJournal(owner),garden:loadLocalGarden(`arab-kingdom-garden-v1:${owner}`)}});status.textContent=t('تم حفظ النسخة على Supabase','Saved to Supabase');});},'gold')]);}),'gold'),
 btn(t('استعادة من حسابي','Restore from my account'),()=>run(async()=>{const saved=await community('backupGet');if(saved.data?.version!==1){status.textContent=t('لا توجد نسخة محفوظة بعد.','No saved backup yet.');return;}const m=modal(t('استبدال الرحلة المحلية؟','Replace local journey?'),[el('p',{},saved.updatedAt||''),btn(t('استبدال واستعادة','Replace and restore'),()=>run(async()=>{if(!saveJournalSelection(owner,saved.data.journal))throw Error('SAVE_FAILED');writeLinkedItem(localStorage,`arab-kingdom-garden-v1:${owner}`,JSON.stringify(readGarden(saved.data.garden)));writeLinkedItem(localStorage,`arab-kingdom-local-round-v1:${owner}`,null);m.close();root.close();toast(t('تمت الاستعادة','Restored'));document.dispatchEvent(new Event('cloud:changed'));}),'gold')]);}),'blue'),status]);return root;
}
