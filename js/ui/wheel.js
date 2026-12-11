import {PRIZES,pickPrize,applyPrize,targetRotation,FREE_MS,EXTRA_COST} from '../core/wheel.js';
import {el,btn,modal,toast} from './dom.js';
import {me,db,save} from './store.js';
import {sound} from './sound.js';
const random=()=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]/4294967296;};
export function openWheel(refresh){
 const en=db.settings.lang==='en',tx=(ar,enText)=>en?enText:ar;
 const p=me();let busy=false,rotation=0;
 const disc=el('div',{class:'fortune-disc'},PRIZES.map((pr,i)=>el('span',{class:'fortune-prize',style:`--angle:${i*45+22.5}deg`},`${pr.label} ${pr.type==='coins'?'🪙':pr.type==='gems'?'💎':pr.type==='lives'?'❤️':'🔨'}`)));
 const result=el('div',{class:'wheel-result',role:'status','aria-live':'polite'});
 const free=()=>Date.now()-(p.wheelFreeAt||0)>=FREE_MS;
 const one=btn('',()=>spin(1),'gold'),ten=btn(tx('10 تدويرات · 150 💎','10 spins · 150 💎'),()=>spin(10),'blue');
 const update=()=>{one.textContent=free()?tx('تدويرة مجانية','Free spin'):`${tx('تدويرة','Spin')} · ${EXTRA_COST} 💎`;one.disabled=ten.disabled=busy;};
 let timer;
 const m=modal(tx('العجلة الملكية','Royal wheel'),[el('p',{class:'note'},tx('مجانية كل 4 ساعات. العشر تدويرات مدفوعة بالكامل. النتائج تُحفظ فورًا حتى لو أغلقت النافذة.','Free every 4 hours. Ten spins cost the full amount. Results save immediately, even if you close.')),el('div',{class:'fortune-frame'},el('b',{class:'fortune-pointer','aria-hidden':'true'},'▼'),disc),one,ten,result,el('details',{},el('summary',{},tx('الجوائز والاحتمالات','Rewards and odds')),PRIZES.map(pr=>el('p',{},`${pr.label} ${pr.type} · ${pr.weight}%`)))],{onClose:()=>{clearTimeout(timer);refresh();}});
 function spin(count){
  if(busy||!m.root.isConnected)return;
  const isFree=count===1&&free(),cost=isFree?0:count*EXTRA_COST;
  if(!Number.isSafeInteger(p.gems)||p.gems<cost)return toast(tx('الجواهر غير كافية','Not enough gems'));
  busy=true;update();const prizes=[];
  p.gems-=cost;if(isFree)p.wheelFreeAt=Date.now();
  for(let i=0;i<count;i++){
   const prize=pickPrize(random()),delta=applyPrize(prize,p);prizes.push({prize,delta});
   p.coins+=delta.coins;p.gems+=delta.gems;p.lives+=delta.lives;
   if(delta.booster)p.boosters[delta.booster]=(p.boosters[delta.booster]||0)+1;
  }
  p.lastWheelResults=prizes.map(({prize,delta})=>({id:prize.id,coins:delta.coins,gems:delta.gems,lives:delta.lives,booster:delta.booster}));save();
  let index=0;
  const animate=()=>{
   if(!m.root.isConnected)return;
   const {prize,delta}=prizes[index];const target=targetRotation(PRIZES.indexOf(prize),count===10?2:6,(random()-.5)*20);
   rotation=Math.ceil(rotation/360)*360+target;
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   const duration=reduced?0:count===10?1000:4000;
   disc.style.transition=`transform ${duration}ms cubic-bezier(.12,.65,.12,1)`;disc.style.transform=`rotate(${rotation}deg)`;
   timer=setTimeout(()=>{
    if(!m.root.isConnected)return;
    sound.play('reward');result.append(el('p',{},`${index+1}/${count} · ${delta.coins?'🪙 '+delta.coins:delta.gems?'💎 '+delta.gems:delta.booster?'🔨 '+delta.booster:'❤️ '+delta.lives}`));
    index++;if(index<count)animate();else {busy=false;update();}
   },duration+50);
  };
  result.replaceChildren();animate();
 }
 update();
 if(p.lastWheelResults?.length)result.append(el('small',{},tx('آخر نتائج محفوظة: ','Last saved results: ')+p.lastWheelResults.map(x=>x.coins?`${x.coins} 🪙`:x.gems?`${x.gems} 💎`:x.booster||`${x.lives} ❤️`).join(' · ')));
}
