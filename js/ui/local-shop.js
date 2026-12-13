import {purchase} from '../core/economy.js';
import {CONFIG} from '../config/game.js';
import {loadJournal,journeyOwner,updateLocalWallet} from './journal.js';
import {db} from './store.js';
import {el,img,btn,modal,toast} from './dom.js';
export function openLocalShop(onCloud){
 const owner=journeyOwner(),en=db.settings.lang==='en',txt=(ar,eng)=>en?eng:ar,body=el('div',{class:'daily-journey'}),m=modal(txt('متجر الرحلة المحلية','Local journey shop'),body);
 function draw(){if(journeyOwner()!==owner)return m.close();const wallet=loadJournal(owner).wallet;
  body.replaceChildren(el('p',{class:'note'},txt('عملات وأدوات محلية محفوظة على الجهاز؛ لا ترتبط بالشحن أو الرصيد المدفوع أو الحساب السحابي.','Device-local coins and tools, not cash top-ups, paid gems or cloud balances.')),el('h3',{},`🪙 ${wallet.coins}`),
   ...['hammer','arrow','cannon','shuffle'].map(key=>el('div',{class:'row card'},img(`boosters/${key}`,'shop-art',''),el('span',{},`${key} ×${wallet.boosters[key]}`),btn(`🪙 ${CONFIG.prices[key]}`,()=>{
    const confirm=modal(txt('تأكيد شراء أداة محلية','Confirm local tool purchase'),[el('p',{},`${key} · ${CONFIG.prices[key]} 🪙`),btn(txt('تأكيد','Confirm'),()=>{confirm.close();if(journeyOwner()!==owner)return m.close();if(!updateLocalWallet(owner,w=>purchase(w,key,CONFIG)==='ok'))toast(txt('الرصيد غير كافٍ أو تعذر الحفظ.','Insufficient coins or save failed.'));draw();},'gold')]);
   },'blue small',{disabled:wallet.coins<CONFIG.prices[key]}))),onCloud?btn(txt('متجر الحساب السحابي · يتطلب الإنترنت','Cloud account store · internet required'),()=>{m.close();onCloud();},'blue small'):null);
 }draw();return m;
}
