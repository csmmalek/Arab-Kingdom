import {PIECE_ART} from '../config/piece-art.js';
// مختبر منفصل: لا يكتب تقدمًا أو يبدّل أصول اللعبة.
import { sound } from './sound.js';
const canvas = document.querySelector('#canvas'), ctx = canvas.getContext('2d');
const W = 480, U = W / 8, source = 27, X = (3.5)*U, Y = (3.5)*U;
canvas.width = canvas.height = W * Math.min(devicePixelRatio || 1, 1.5);
ctx.setTransform(canvas.width/W,0,0,canvas.height/W,0,0);
const load = src => new Promise(resolve => {const img = new Image();img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src=src;});
const names = ['barrel','propeller','rocket-h','rocket-v','light'];
const labels = ['برميل القنبلة','المروحة الجليدية','صاروخ أفقي','صاروخ عمودي','كرة الجواهر'];
const duration = {barrel:1900,propeller:2200,'rocket-h':1500,'rocket-v':1500,light:3100};
const art = Object.fromEntries(await Promise.all([...names,'propeller-body','propeller-rotor'].map(async name=>[name,await load(`assets/new-boosters/${name}.png`)])));
const tile = await load('assets/hud_elements/tile.webp');
const gems = await Promise.all(['lion','diamond','pearl','crown'].map(k=>load(`assets/${PIECE_ART[k]}`)));
const empty = document.createElement('canvas'), full = document.createElement('canvas');empty.width=empty.height=full.width=full.height=W;
const ec=empty.getContext('2d'), fc=full.getContext('2d');
const gemAt=i=>gems[(i+Math.floor(i/8))%gems.length];
for(let i=0;i<64;i++){const x=i%8*U,y=Math.floor(i/8)*U;ec.fillStyle='#12344a';ec.fillRect(x,y,U,U);if(tile)ec.drawImage(tile,x,y,U,U);}
fc.drawImage(empty,0,0);for(let i=0;i<64;i++){const g=gemAt(i);if(g)fc.drawImage(g,i%8*U+8,Math.floor(i/8)*U+8,U-16,U-16);}
const glow=document.createElement('canvas');glow.width=glow.height=128;const gc=glow.getContext('2d'),grad=gc.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'#fff7d5');grad.addColorStop(.25,'#ffe2a2c0');grad.addColorStop(.6,'#9cdeff60');grad.addColorStop(1,'#89d9ff00');gc.fillStyle=grad;gc.fillRect(0,0,128,128);
let selected='barrel',slow=false,start=0,raf=0,played=false,sounded=false,hiddenAt=0;
const ART_SCALE=.72, artwork=new Set(Object.values(art));
const phase=document.querySelector('#phase'),progress=document.querySelector('#progress');
const clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>1-(1-clamp(t))**3;
function sprite(img,x,y,w,h=w,angle=0,alpha=1){if(!img)return;if(artwork.has(img)){w*=ART_SCALE;h*=ART_SCALE;}ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(img,-w/2,-h/2,w,h);ctx.restore();}
function aura(x,y,r,a=1){sprite(glow,x,y,r*2,r*2,0,a);}
function ring(x,y,r,a=1,color='#dbf4ff'){ctx.save();ctx.globalAlpha=a;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,Math.max(.1,r),0,Math.PI*2);ctx.stroke();ctx.restore();}
function clearCell(i,t,forceX=0,forceY=0){
 const x=i%8*U,y=Math.floor(i/8)*U,cx=x+U/2,cy=y+U/2;
 ctx.drawImage(empty,x,y,U,U,x,y,U,U);
 if(t>=1)return;
 const img=gemAt(i),w=U-16,q=clamp(t);
 if(q<.06){sprite(img,cx,cy,w*(1+q),w*(1-q));return;}
 // ست شظايا تحمل نسيج الجوهرة الأصلية. لا تصغير/إخفاء كبديل للكسر.
 const fly=clamp((q-.06)/.94);
 for(let k=0;k<6;k++){
  const angle=k*Math.PI/3,spread=(18+(i+k)%3*5)*fly;
  ctx.save();ctx.globalAlpha=(1-fly)**.7;
  ctx.translate(cx+Math.cos(angle)*spread+forceX*fly,cy+Math.sin(angle)*spread+forceY*fly+17*fly*fly);
  ctx.rotate((k%2?1:-1)*fly*.9);
  ctx.beginPath();ctx.moveTo(0,0);
  ctx.lineTo(Math.cos(angle-.58)*w*.73,Math.sin(angle-.58)*w*.73);
  ctx.lineTo(Math.cos(angle+.58)*w*.73,Math.sin(angle+.58)*w*.73);ctx.closePath();ctx.clip();
  if(img)ctx.drawImage(img,-w/2,-w/2,w,w);ctx.restore();
 }
 if(q<.38){ctx.save();ctx.globalAlpha=(1-q/.38)*.9;ctx.strokeStyle='#f0fcff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(cx-w*.35,cy-w*.28);ctx.lineTo(cx+2,cy-3);ctx.lineTo(cx-3,cy+4);ctx.lineTo(cx+w*.3,cy+w*.33);ctx.stroke();ctx.restore();}
}
function spark(x,y,t,count=12,color='#c1efff',spread=100){for(let i=0;i<count;i++){const a=i*2.39996,d=spread*(.55+(i%3)*.2)*ease(t),xx=x+Math.cos(a)*d,yy=y+Math.sin(a)*d+45*t*t;ctx.save();ctx.translate(xx,yy);ctx.rotate(a+t*5);ctx.globalAlpha=(1-clamp(t))**1.5;ctx.fillStyle=i%3?color:'#ffe4a0';ctx.beginPath();ctx.moveTo(-3,-6);ctx.lineTo(4,-2);ctx.lineTo(2,5);ctx.lineTo(-2,3);ctx.closePath();ctx.fill();ctx.restore();}}
function burst(x,y,t,r=110){if(t<0||t>1)return;aura(x,y,r*(.4+ease(t)*.8),(1-t)**2);ring(x,y,r*ease(t),(1-t)**2);spark(x,y,t,14,'#d4f6ff',r);}
function soundAt(t,threshold,name){if(!sounded&&t>=threshold){sounded=true;sound.play(name);}}
function barrel(t){const fire=620;const scale=t<400?1+Math.sin(t/52)*.025:t<fire?1-.13*((t-400)/(fire-400)):1;
 if(t<fire){sprite(art.barrel,X,Y,U*1.9*scale,U*2.05/scale,Math.sin(t/35)*.025*clamp(t/400));const fuse=(t/80)%1;aura(X+U*.13,Y-U*.54,7+fuse*7,.9);spark(X+U*.13,Y-U*.54,(t%210)/210,3,'#ffcf72',15);}
 if(t>=fire){const q=clamp((t-fire)/950);for(let i=0;i<64;i++){const d=Math.hypot(i%8-3,Math.floor(i/8)-3);if(i!==source&&d<=2.9&&t>fire+d*42)clearCell(i,clamp((t-fire-d*42)/310),(i%8-3)*10,(Math.floor(i/8)-3)*10);}
 burst(X,Y,q,U*2.6);if(q>.08)ring(X,Y,U*2.2*ease((q-.08)/.9),(1-q)**2,'#82dfff');
 // شظايا تحمل نسيج البرميل الحقيقي، لا مربعات أو دوائر بديلة.
 const img=art.barrel;if(img)for(let r=0;r<4;r++)for(let c=0;c<3;c++){const k=r*3+c,cx=(c+.5)/3-.5,cy=(r+.5)/4-.5,a=Math.atan2(cy,cx),d=(65+(k%4)*19)*q;ctx.save();ctx.globalAlpha=(1-q)**.75;ctx.translate(X+cx*U*1.9*ART_SCALE+Math.cos(a)*d,Y+cy*U*2.05*ART_SCALE+Math.sin(a)*d+125*q*q);ctx.rotate((k%2?1:-1)*q*(.6+k%3));const w=U*1.9*ART_SCALE/3,h=U*2.05*ART_SCALE/4;ctx.beginPath();ctx.moveTo(-w*.5,-h*.42);ctx.lineTo(w*.36,-h*.5);ctx.lineTo(w*.5,h*.28);ctx.lineTo(-w*.3,h*.5);ctx.closePath();ctx.clip();ctx.drawImage(img,c*img.width/3,r*img.height/4,img.width/3,img.height/4,-w/2,-h/2,w,h);ctx.restore();}}
 soundAt(t,fire,'blast');phase.textContent=t<400?'الفتيل • ترقّب':t<fire?'ضغط وتوتر':t<1000?'صدمة وتفكك':'حطام وسكون';}
function rocket(t,vertical){const fire=320,flight=t-fire;const speed=U/100;const img=art[selected];if(t<fire){aura(X,Y,U*.7*clamp(t/fire),.6);sprite(img,X,Y,U*(vertical?1.05:1.7),U*(vertical?1.7:1.05),Math.sin(t/45)*.02);}
 else{
 for(let i=0;i<8;i++){const cell=vertical?i*8+3:24+i,d=Math.abs(i-3);if(cell!==source&&flight>=d*100)clearCell(cell,clamp((flight-d*100)/310),vertical?0:Math.sign(i-3)*22,vertical?Math.sign(i-3)*22:0);}
 for(const direction of [-1,1]){const d=flight*speed;const px=X+(vertical?0:d*direction),py=Y+(vertical?d*direction:0);ctx.save();ctx.translate(px,py);ctx.rotate(vertical?(direction>0?Math.PI/2:-Math.PI/2):(direction>0?0:Math.PI));ctx.globalAlpha=.65;ctx.fillStyle='#b5edff';ctx.beginPath();ctx.moveTo(-U*.4,-5);ctx.lineTo(-U*1.9,0);ctx.lineTo(-U*.4,5);ctx.fill();ctx.restore();aura(px,py,U*.45,.5);for(let k=0;k<4;k++){const d=(k+1)*U*.3,age=((flight/240)+k*.2)%1;const xx=px-(vertical?0:direction*d),yy=py-(vertical?direction*d:0);aura(xx,yy,U*(.08+age*.1),.3*(1-age));}
 if(img){ctx.save();ctx.translate(px,py);ctx.scale(.78,.78);if(vertical){const sy=direction<0?0:img.height/2;ctx.drawImage(img,0,sy,img.width,img.height/2,-U*.55,-U*.45,U*1.1,U*.9);}else{const sx=direction<0?0:img.width/2;ctx.drawImage(img,sx,0,img.width/2,img.height,-U*.45,-U*.55,U*.9,U*1.1);}ctx.restore();}}
 }
 soundAt(t,fire,'rocket');phase.textContent=t<fire?'شحن الجليد':'انقسام • اندفاع • إصابة متتابعة';}
function propeller(t){const lift=clamp(t/350),travel=clamp((t-350)/1200),target=14,tx=(target%8+.5)*U,ty=(Math.floor(target/8)+.5)*U;const px=X+(tx-X)*ease(travel),py=Y+(ty-Y)*ease(travel)-Math.sin(travel*Math.PI)*75-lift*10;const impact=1600;
 ctx.save();ctx.globalAlpha=.2;ctx.fillStyle='#010e20';ctx.beginPath();ctx.ellipse(px,Y+(ty-Y)*travel+25,U*.48*(1-travel*.4),U*.12,0,0,Math.PI*2);ctx.fill();ctx.restore();
 if(t<350){for(let k=0;k<3;k++)ring(X,Y+U*.4,U*(.3+((t/500+k*.25)%1)),.25*(1-lift));}
 if(t<impact){const w=U*1.8*(1-travel*.2);sprite(art['propeller-body'],px,py,w,w*301/331);ctx.save();ctx.translate(px,py-U*.28);ctx.scale(1, .45+.55*Math.abs(Math.cos(t/(lift<1?85:28))));sprite(art['propeller-rotor'],0,U*.28,w,w*301/331,Math.sin(t/44)*.06);ctx.restore();}
 else{clearCell(target,clamp((t-impact)/170));burst(tx,ty,clamp((t-impact)/500),U*1.2);}
 soundAt(t,impact,'crack');phase.textContent=t<350?'تشغيل الريش • إقلاع':t<impact?'ارتفاع وقوس طيران':'هبوط موجّه • إصابة';}
const targets=[2,12,17,22,32,37,41,46,51,60,6,58];
// قوام الوهج الملون مخبوز مسبقًا، لا فلاتر blur أو عقد DOM أثناء البرق.
const electricColors=['#ffcc62','#65e5ff','#c792ff','#83f5ad','#ff8db5'];
const coloredGlow=electricColors.map(color=>{const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),r=g.createRadialGradient(48,48,0,48,48,48);r.addColorStop(0,color+'dd');r.addColorStop(.35,color+'88');r.addColorStop(1,color+'00');g.fillStyle=r;g.fillRect(0,0,96,96);return c;});
function colorAura(x,y,r,k,a=1){sprite(coloredGlow[k%5],x,y,r*2,r*2,0,a);}
function lightning(x,y,tx,ty,t,color,alpha=1,reach=1){
 const dx=(tx-x)*reach,dy=(ty-y)*reach,len=Math.hypot(dx,dy);if(len<1)return;
 const nx=-dy/len,ny=dx/len,count=Math.max(5,Math.ceil(len/17)),frame=Math.floor(t/85);
 const pts=[];for(let j=0;j<=count;j++){const q=j/count,jitter=j===0||j===count?0:Math.sin(j*12.73+frame*7.31)*Math.sin(q*Math.PI)*13;pts.push([x+dx*q+nx*jitter,y+dy*q+ny*jitter]);}
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
 for(const [width,a,ink]of [[8,.13,color],[3,.85,color],[1.05,1,'#f5fcff']]){ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.globalAlpha=alpha*a;ctx.beginPath();pts.forEach(([px,py],j)=>j?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.stroke();}
 const m=Math.floor(count*.6),p=pts[m];ctx.globalAlpha=alpha*.7;ctx.strokeStyle=color;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(p[0]+nx*15+dx*.09,p[1]+ny*15+dy*.09);ctx.lineTo(p[0]+nx*11+dx*.18,p[1]+ny*11+dy*.18);ctx.stroke();ctx.restore();
}
function light(t){const fire=1950,step=110,n=Math.min(targets.length,Math.max(0,Math.floor((t-250)/step)));
 if(t<fire){
  const pulse=.5+.5*Math.sin(t/160),orbR=U*.61;
  // هالة بألوان الأحجار تدور حول الكرة؛ لمعان ناعم لا وميض شاشة كامل.
  for(let k=0;k<5;k++){const a=t/600+k*Math.PI*2/5,px=X+Math.cos(a)*orbR*.65,py=Y+Math.sin(a)*orbR*.65;colorAura(px,py,U*.5,k,.5+pulse*.18);}
  sprite(art.light,X,Y,U*(1.65+pulse*.06),U*(1.65+pulse*.06),Math.sin(t/350)*.07);
  for(let k=0;k<5;k++){const a=t/430+k*Math.PI*2/5,px=X+Math.cos(a)*orbR,py=Y+Math.sin(a)*orbR*.78;colorAura(px,py,9,k,.8);ctx.fillStyle=electricColors[k];ctx.beginPath();ctx.arc(px,py,2.2,0,Math.PI*2);ctx.fill();}
  for(let k=0;k<n;k++){const i=targets[k],tx=(i%8+.5)*U,ty=(Math.floor(i/8)+.5)*U;clearCell(i,1);sprite(gemAt(i),tx,ty,(U-16)*(1+pulse*.08),(U-16)*(1+pulse*.08),Math.sin(t/170+k)*.025);colorAura(tx,ty,U*.52,k,.35+pulse*.2);ring(tx,ty,U*(.36+pulse*.025),.8,electricColors[k%5]);
   // خيط باقٍ بعد التحديد، مع شحنة أقوى على أحدث هدفين.
   lightning(X,Y,tx,ty,t+k*19,electricColors[k%5],k>=n-2?.6:.16);
  }
  if(t>250&&n<targets.length){const i=targets[n],q=((t-250)%step)/step,tx=(i%8+.5)*U,ty=(Math.floor(i/8)+.5)*U;lightning(X,Y,tx,ty,t,electricColors[n%5],1,q);colorAura(X+(tx-X)*q,Y+(ty-Y)*q,14,n,.9);}
  if(t>1570){ring(X,Y,U*(.63+.12*Math.sin((t-1570)/250)),.7,'#ecd5ff');}
 }else{const q=clamp((t-fire)/580);for(let k=0;k<targets.length;k++){const i=targets[k],tx=(i%8+.5)*U,ty=(Math.floor(i/8)+.5)*U;clearCell(i,q);colorAura(tx,ty,U*(.5+q),k,(1-q)**2);ring(tx,ty,U*ease(q),1-q,electricColors[k%5]);spark(tx,ty,q,4,electricColors[k%5],U*.65);if(q<.25)lightning(X,Y,tx,ty,t,electricColors[k%5],(1-q*4)*.8);}burst(X,Y,q,U*1.5);}
 soundAt(t,fire,'lightBurst');phase.textContent=t<250?'شحن الأحجار • وهج متعدد الألوان':t<1570?'برق متفرع • شحن قطعة بعد قطعة':t<fire?'كل الأهداف مشحونة':'تفريغ كهربائي • انفجار الألوان';}
function draw(now){raf=0;const t=Math.min(duration[selected],(now-start)*(slow ? .5 : 1));ctx.clearRect(0,0,W,W);ctx.drawImage(full,0,0);clearCell(source,1);
 if(selected==='barrel')barrel(t);else if(selected==='propeller')propeller(t);else if(selected==='light')light(t);else rocket(t,selected==='rocket-v');
 progress.style.width=`${t/duration[selected]*100}%`;if(t<duration[selected])raf=requestAnimationFrame(draw);else{phase.textContent='انتهت الحركة — أعد التجربة';played=false;}}
function play(){cancelAnimationFrame(raf);start=performance.now();played=true;sounded=false;raf=requestAnimationFrame(draw);}
for(let i=0;i<names.length;i++){const b=document.createElement('button');b.className='asset'+(i===0?' selected':'');b.innerHTML=`<img src="assets/new-boosters/${names[i]}.png" alt=""><span>${labels[i]}</span>`;b.onclick=()=>{selected=names[i];document.querySelector('#name').textContent=labels[i];document.querySelectorAll('.asset').forEach(x=>x.classList.toggle('selected',x===b));play();};document.querySelector('.choices').append(b);}
document.querySelector('#play').onclick=play;document.querySelector('#slow').onclick=()=>{slow=!slow;document.querySelector('#slow').setAttribute('aria-pressed',String(slow));play();};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&played){hiddenAt=performance.now();cancelAnimationFrame(raf);}else if(hiddenAt&&played){start+=performance.now()-hiddenAt;hiddenAt=0;raf=requestAnimationFrame(draw);}});
sound.preload();play();
