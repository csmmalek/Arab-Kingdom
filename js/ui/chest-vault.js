import {el,img,btn,modal,replaceContent} from './dom.js';
import {db} from './store.js';
import {getSupabase} from '../supabase/client.js';
import {chestVault,vaultMessage} from '../supabase/chest-vault.js';
import {VAULT_TIERS,chestStatus,chestSeconds} from '../core/chest-vault.js';
import {RARITIES} from '../../src/chest/profiles.js';
export function openChestVault(owner){
 const en=db.settings.lang==='en',txt=(ar,b)=>en?b:ar,body=el('div',{class:'chest-vault'}),m=modal(txt('خزنة صناديقي','My chest vault'),body);
 let dead=false,busy=false,generation=0,sub=null,timer=null,state=null,serverAnchor=0,localAnchor=0;
 const status=el('p',{role:'status',class:'note'}),clocks=[];
 const alive=()=>!dead&&m.root.isConnected;
 function close(){if(dead)return;dead=true;generation++;clearInterval(timer);sub?.unsubscribe();observer.disconnect();window.removeEventListener('online',connection);window.removeEventListener('offline',connection);}
 const observer=new MutationObserver(()=>{if(!m.root.isConnected)close();});observer.observe(m.root.parentNode,{childList:true});
 const connection=()=>{if(alive()&&!busy)draw();};window.addEventListener('online',connection);window.addEventListener('offline',connection);
 const now=()=>serverAnchor+Math.max(0,performance.now()-localAnchor);
 function tick(){if(!alive()||!state)return;for(const {chest,node}of clocks){const seconds=chestSeconds(chest,now());node.textContent=seconds?`${Math.floor(seconds/3600)}:${String(Math.floor(seconds/60)%60).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`:txt('انتهى الوقت المعروض — حدّث للتحقق من السيرفر','Displayed time elapsed — refresh for server confirmation');}}
 function rewardText(rewards){const labels={coins:txt('عملة','coins'),gems:txt('جوهرة','gems'),hammer:txt('مطرقة','hammer'),arrow:txt('سهم','arrow'),cannon:txt('مدفع','cannon'),shuffle:txt('خلط','shuffle')};return Object.entries(rewards).map(([k,v])=>`${v} ${labels[k]||k}`).join(' · ');}
 async function run(tier,action){
  if(!alive()||busy)return;busy=true;body.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{const receipt=await chestVault.act(owner,tier,action);if(!alive())return;await draw();if(!alive())return;
   if(Object.keys(receipt.rewards).length){try{await (await import('../../src/chest/ChestManager.js')).openAcknowledgedReward({owner,requestId:receipt.requestId,source:'vault',receipt});}catch{if(alive())status.textContent=txt('المكافأة محفوظة في الحساب؛ تعذر عرض الفتح.','Reward saved to your account; opening display unavailable.');}}
  }catch(error){if(alive()){await draw();if(alive())status.textContent=vaultMessage(error,en);}}
  finally{busy=false;if(alive())body.querySelectorAll('button[data-vault-action]').forEach(b=>b.disabled=false);}
 }
 function confirm(chest){const c=modal(txt('استخدام مفتاح؟','Use one key?'),[el('p',{},txt('سيُستهلك مفتاح واحد ويُفتح هذا الصندوق فورًا دون خصم عملات أو جواهر.','One key is consumed to open this chest immediately, without charging coins or gems.')),btn(txt('استخدم مفتاحًا','Use one key'),()=>{c.close();run(chest.tier,'key');},'gold'),btn(txt('إلغاء','Cancel'),()=>c.close(),'blue')]);}
 async function draw(){
  const ticket=++generation;clearInterval(timer);clocks.length=0;state=null;
  if(navigator.onLine===false){replaceContent(body,el('p',{role:'status'},txt('اتصل لقراءة الصناديق والمفاتيح والوقت من السيرفر. لا يمكن جمع مكافأة محليًا.','Connect to read your chests, keys and server timers. Rewards cannot be claimed locally.')),btn(txt('إعادة المحاولة','Retry'),draw,'blue'));return;}
  replaceContent(body,el('p',{},txt('جارٍ قراءة خزنة الحساب…','Loading account vault…')));
  try{
   const s=await chestVault.state(owner);if(!alive()||ticket!==generation)return;state=s;serverAnchor=Date.parse(s.serverNow);localAnchor=performance.now();
   const pending=chestVault.pending(owner);
   replaceContent(body,el('div',{class:'vault-summary'},el('b',{class:'vault-keys'},img('blockers/key','vault-key-icon',txt('مفاتيح','Keys')),String(s.keys)),el('span',{},`${s.verifiedWins} ${txt('انتصارًا موثقًا','verified wins')}`)),el('p',{class:'note'},txt('خمسة صناديق إنجاز مضمونة لكل حساب، مرة واحدة لكل صندوق. مفتاح لكل 10 مراحل مختلفة فزت بها وجرى توثيقها. ليست بطاقات الألبوم ولا صناديق المتجر المدفوعة.','Five guaranteed milestone chests per account, each awarded once. Earn one key per 10 different verified level wins. Separate from album cards and paid shop chests.')),status);
   status.textContent='';
   if(pending){body.append(el('p',{class:'note'},txt('طلب ينتظر التأكيد؛ أعد نفس الطلب دون استهلاك مفتاح أو مكافأة مرتين.','A request awaits confirmation; retry it without spending a key or granting rewards twice.')),btn(txt('تأكيد الطلب المعلق','Confirm pending request'),()=>run(pending.tier,pending.action),'gold',{'data-vault-action':'pending'}));return;}
   for(const chest of s.chests){
    const tier=VAULT_TIERS.find(t=>t.tier===chest.tier);if(!tier)continue;const phase=chestStatus(chest,now());
    const card=el('article',{class:`vault-chest vault-${tier.rarity.toLowerCase()}`,'data-vault-tier':chest.tier,'data-vault-state':phase,style:`--vault-color:${RARITIES[tier.rarity].color}`},img(`chests/thumbs/${tier.profile}.webp`,'vault-chest-art',''),el('h3',{},en?tier.en:tier.ar),el('b',{},RARITIES[tier.rarity].label[en?1:0]),el('p',{class:'note'},rewardText(chest.rewards)));
    if(phase==='locked')card.append(el('p',{},`🔒 ${s.verifiedWins}/${chest.wins} ${txt('مراحل موثقة','verified levels')}`));
    else if(phase==='opened')card.append(el('p',{},txt('✓ جُمعت المكافأة','✓ Reward claimed')));
    else{
     if(phase==='sealed')card.append(btn(`${txt('ابدأ الفتح المجاني','Start free unlock')} · ${Math.ceil(chest.seconds/60)} ${txt('دقيقة','min')}`,()=>run(chest.tier,'start'),'blue small',{'data-vault-action':'start'}));
     if(phase==='unlocking'){const node=el('p',{class:'vault-clock',dir:'ltr'});clocks.push({chest,node});card.append(node);}
     if(phase==='ready')card.append(btn(txt('افتح واجمع','Open and claim'),()=>run(chest.tier,'claim'),'gold',{'data-vault-action':'claim'}));
     if(s.keys>0&&phase!=='ready')card.append(btn(txt('فتح بمفتاح واحد','Open with one key'),()=>confirm(chest),'blue small',{'data-vault-action':'key'}));
    }body.append(card);
   }
   body.append(btn(txt('تحديث حالة السيرفر','Refresh server state'),()=>{if(!busy)draw();},'blue'));tick();timer=setInterval(tick,1000);
  }catch(error){if(alive()&&ticket===generation)replaceContent(body,el('p',{role:'alert'},vaultMessage(error,en)),btn(txt('إعادة المحاولة','Retry'),draw,'blue'));}
 }
 getSupabase().then(c=>{if(!alive())return;sub=c.auth.onAuthStateChange((_event,s)=>{if(s?.user.id!==owner)m.close();}).data.subscription;if(dead)sub.unsubscribe();}).catch(()=>{});
 draw();return m;
}
