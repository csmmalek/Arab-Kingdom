import {COLORS} from '../core/defs.js';
// Device-only developer controls. Cloud authority is never granted by this panel.
import {db,save} from './store.js';
import {CONFIG} from '../config/game.js';
import {generateLevel} from '../core/levels.js';
import {el,btn,modal,toast,closeAll} from './dom.js';
export function openDeveloperTools(){
 const en=db.settings.lang==='en',t=(ar,enText)=>en?enText:ar,body=el('div',{class:'settings'});
 const number=(label,value,min,max,step=1)=>{const input=el('input',{type:'number',value,min,max,step,'aria-label':label});return {input,node:el('label',{class:'gui-control'},el('span',{},label),input),read:()=>Math.max(min,Math.min(max,Number(input.value)||min))};};
 const section=title=>{const node=el('details',{class:'gui-section',open:true},el('summary',{},title));body.append(node);return node;};
 const economy=section(t('أسعار الأدوات المحلية','Local tool prices')),prices={};
 for(const [key,ar] of Object.entries({hammer:'المطرقة',arrow:'السهم',cannon:'المدفع',shuffle:'الخلط'})){const f=number(en?key:ar,CONFIG.prices[key],0,100000);prices[key]=f;economy.append(f.node);}
 economy.append(btn(t('حفظ الأسعار','Save prices'),()=>{const values=Object.fromEntries(Object.entries(prices).map(([key,f])=>[key,Math.round(f.read())]));db.overrides.config.prices={...CONFIG.prices,...values};Object.assign(CONFIG.prices,values);save();toast(t('تم حفظ الأسعار محليًا','Prices saved locally'));},'gold small'));
 const levels=section(t('اختبار وتعديل المراحل','Level tuning and testing'));
 const n=number(t('المرحلة','Level'),1,1,500),moves=number(t('الحركات','Moves'),generateLevel(1).moves,5,100),colors=number(t('ألوان القطع','Piece colors'),generateLevel(1).colors.length,3,COLORS.length);
 n.input.addEventListener('change',()=>{const l=generateLevel(Math.round(n.read()),db.overrides.levels[Math.round(n.read())]);moves.input.value=l.moves;colors.input.value=l.colors.length;});
 levels.append(n.node,moves.node,colors.node,btn(t('حفظ تعديل المرحلة','Save level tuning'),()=>{db.overrides.levels[Math.round(n.read())]={moves:Math.round(moves.read()),colors:COLORS.slice(0,Math.round(colors.read()))};save();toast(t('حُفظ التعديل؛ الجولات المعدلة لا تمنح مكافآت','Saved; tuned rounds grant no rewards'));},'gold small'),btn(t('اختبار المرحلة دون مكافآت','Test without rewards'),async()=>{const {play}=await import('./screens.js');closeAll();play(Math.round(n.read()),{test:true});},'blue small'),btn(t('إعادة هذه المرحلة للأصل','Reset this level'),()=>{delete db.overrides.levels[Math.round(n.read())];save();toast('✓');},'blue small'));
 body.append(el('p',{class:'note'},t('هذه لوحة تطوير محلية: لا تعدّل أرصدة Supabase ولا تمنح صلاحية مشرف سحابي. إدارة الحسابات والتحالفات والموسم سحابياً لم تُنقل بعد.','Device-only development tools: no Supabase balance changes or cloud admin grants. Cloud account, alliance and season administration has not been migrated yet.')));
 modal(t('لوحة التطوير المحلية','Local developer tools'),body);
}
