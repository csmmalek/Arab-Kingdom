import {propellerPose} from './helper-motion.js';
import {PIECE_ART} from '../config/piece-art.js';
import { createPreviewScene, PREVIEW_SCENES, PREVIEW_HELPERS } from '../core/preview-scenes.js';
import { impactDelay, FX_TIME, zapTargets, zapRelease } from './fx-timeline.js';
import { sound } from './sound.js';
const $=s=>document.querySelector(s), canvas=$('#canvas'),ctx=canvas.getContext('2d');
const W=480,U=60,DPR=Math.min(devicePixelRatio||1,1.5);canvas.width=canvas.height=W*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);
const point=i=>[(((i%8)+8)%8+.5)*U,(Math.floor(i/8)+.5)*U],clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>1-(1-clamp(n))**3;
const files={rocketH:'new-boosters/rocket-h.png',rocketV:'new-boosters/rocket-v.png',tnt:'new-boosters/barrel.png',propeller:'new-boosters/propeller.png',light:'new-boosters/light.png',body:'new-boosters/propeller-body.png',rotor:'new-boosters/propeller-rotor.png',tile:'hud_elements/tile.webp'};
for(const color of ['lion','hexagon','diamond','pearl','crown'])files[color]=PIECE_ART[color];
const images={};await Promise.all(Object.entries(files).map(([k,file])=>new Promise(resolve=>{const img=new Image();img.onload=()=>{images[k]=img;resolve();};img.onerror=resolve;img.src=`assets/${file}`;})));
const base=document.createElement('canvas');base.width=base.height=W;const bc=base.getContext('2d');bc.fillStyle='#123449';bc.fillRect(0,0,W,W);if(images.tile)for(let i=0;i<64;i++)bc.drawImage(images.tile,i%8*U,Math.floor(i/8)*U,U,U);
const colors=['#ffd16b','#79e8ff','#cd9bff','#8bf1b4','#ff9bc8'];
const glows=colors.map(c=>{const el=document.createElement('canvas');el.width=el.height=96;const g=el.getContext('2d'),r=g.createRadialGradient(48,48,0,48,48,48);r.addColorStop(0,c+'e8');r.addColorStop(.3,c+'88');r.addColorStop(1,c+'00');g.fillStyle=r;g.fillRect(0,0,96,96);return el;});
function sprite(img,x,y,w,h=w,a=0,opacity=1){if(!img||opacity<=0)return;ctx.save();ctx.globalAlpha=clamp(opacity);ctx.translate(x,y);ctx.rotate(a);ctx.drawImage(img,-w/2,-h/2,w,h);ctx.restore();}
function aura(x,y,r,k=1,a=.7){sprite(glows[((k%5)+5)%5],x,y,r*2,r*2,0,a);}
function ring(x,y,r,a=1,k=1){if(r<=0)return;ctx.save();ctx.globalAlpha=clamp(a);ctx.strokeStyle=colors[k%5];ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.restore();}
function piece(p,x,y,scale=1,opacity=1){if(!p)return;const special=!!p.special,w=U*(special ? .87 : .76)*scale;const ratio=p.special==='rocketV'?1.15:p.special==='rocketH'?.76:1;sprite(images[p.special||p.color],x,y,w,w*ratio,0,opacity);}
function lightning(x,y,tx,ty,t,k=1,alpha=1,reach=1){const dx=(tx-x)*reach,dy=(ty-y)*reach,d=Math.hypot(dx,dy);if(d<1)return;const nx=-dy/d,ny=dx/d,n=Math.max(5,Math.ceil(d/18)),pts=[];for(let j=0;j<=n;j++){const q=j/n,v=j===0||j===n?0:Math.sin(j*17.3+Math.floor(t/90)*7.2)*Math.sin(q*Math.PI)*10;pts.push([x+dx*q+nx*v,y+dy*q+ny*v]);}ctx.save();ctx.lineJoin='round';for(const [w,a,c]of [[12,.18,colors[k%5]],[5,.85,colors[k%5]],[1.8,1,'#f9ffff']]){ctx.globalAlpha=alpha*a;ctx.lineWidth=w;ctx.strokeStyle=c;ctx.beginPath();pts.forEach(([xx,yy],i)=>i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy));ctx.stroke();}const p=pts[Math.floor(n*.65)];ctx.globalAlpha=alpha*.6;ctx.strokeStyle=colors[k%5];ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(p[0]+nx*14+dx*.06,p[1]+ny*14+dy*.06);ctx.lineTo(p[0]+nx*10+dx*.13,p[1]+ny*10+dy*.13);ctx.stroke();ctx.restore();}
function shatter(p,i,q,effect){const [x,y]=point(i),ordinary=!effect,flight=clamp(q),w=U*.76;if(q<0){piece(p,x,y);return;}if(q>=1)return;
 // المطابقة اليومية أخف من الصاروخ، والقنبلة لا تجعل كل جوهرة تنفجر مرة ثانية.
 const blast=effect?.type==='blast',count=ordinary?3:blast?2:4,spread=ordinary?7:blast?4:14;let forceX=0,forceY=0;
 if(effect?.type==='row')forceX=Math.sign(i%8-(effect.from===undefined?3:effect.from%8))*12;
 if(effect?.type==='col')forceY=Math.sign(Math.floor(i/8)-(effect.from===undefined?3:Math.floor(effect.from/8)))*12;
 const img=images[p.special||p.color];
 if(p.special){piece(p,x,y,1-flight*.7,1-flight);return;}
 for(let k=0;k<count;k++){const a=k*Math.PI*2/count,half=Math.PI/count+.04;ctx.save();ctx.globalAlpha=(1-flight)**.8;ctx.translate(x+Math.cos(a)*spread*flight+forceX*flight,y+Math.sin(a)*spread*flight+forceY*flight+flight*flight*8);ctx.rotate((k%2?1:-1)*flight*.3);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a-half)*w,Math.sin(a-half)*w);ctx.lineTo(Math.cos(a+half)*w,Math.sin(a+half)*w);ctx.closePath();ctx.clip();if(img)ctx.drawImage(img,-w/2,-w/2,w,w);ctx.restore();}
 if(q<.3&&!blast)aura(x,y,U*.3,1,(1-q/.3)*.5);
}
function planFrame(effects){const scheduled=[],hits=new Map(),impacts=new Map(),activation=new Map();for(const fx of effects){if(!['row','col','blast','fly','zap','create'].includes(fx.type))continue;const source=fx.from??fx.cell,start=source===undefined?0:(activation.get(source)??hits.get(source)??0);if(source!==undefined)activation.set(source,start);const nova=fx.type==='blast'&&fx.radius>=8;scheduled.push({fx,start,nova,sounded:false});for(let i=0;i<64;i++){let delay=nova?1050+Math.hypot(i%8-fx.cell%8,Math.floor(i/8)-Math.floor(fx.cell/8))*22:impactDelay(fx,i);if(delay!==null&&start+delay<(hits.get(i)??Infinity)){hits.set(i,start+delay);impacts.set(i,fx);}}}for(const job of scheduled)if(job.fx.type==='fly'){
 const carried=scheduled.find(other=>other.start>=job.start+FX_TIME.flight&&((other.fx.cell??other.fx.from)===job.fx.to)&&['blast','row','col'].includes(other.fx.type));
 job.carry=carried?(carried.fx.type==='blast'?'tnt':carried.fx.type==='row'?'rocketH':'rocketV'):null;
 }return{scheduled,hits,impacts,duration:Math.max(0,...hits.values())};}
function novaFx(f,t){const [x,y]=point(f.cell),release=1050;const r=U*.48;
 if(t<release){aura(x,y,U*(.6+t/release*.6),2,.4);for(let k=0;k<2;k++){const a=t/160+k*Math.PI;sprite(images.light,x+Math.cos(a)*r*(1-t/release),y+Math.sin(a)*r*.5,U*.85,U*.85,a*.1);}for(let k=0;k<5;k++)ring(x,y,U*(.5+((t/800+k*.2)%1)*.9),.3,k);}
 else{const q=clamp((t-release)/520);aura(x,y,W*(.3+q),1,(1-q)*.6);ring(x,y,W*.95*ease(q),1-q,1);ring(x,y,W*.8*ease(q),.6*(1-q),2);}}
function effectDraw(job,t){const f=job.fx;if(t<0)return;const source=f.from??f.cell??(f.type==='row'?f.r*8+3:3*8+f.c),[x,y]=point(source);
 if(!job.started){job.started=true;
  if(f.type==='fly'){sound.play('propellerStart');job.stopRotor=sound.startLoop(Symbol('preview-rotor'),'propellerLoop',{volume:.8});}
  if(f.type==='zap'||job.nova)sound.play('zap');
 }
 const cue=job.nova?1050:f.type==='zap'?zapRelease(f):f.type==='fly'?FX_TIME.flight:FX_TIME.charge;
 if(!job.sounded&&t>=cue){job.sounded=true;sound.play(f.type==='zap'||job.nova?'lightBurst':f.type==='blast'?'blast':f.type==='fly'?'propellerStop':f.type==='create'?'create':'rocket');}
 if(f.type==='fly'&&t>=FX_TIME.flight)job.stopRotor?.();
 if(job.nova){novaFx(f,t);return;}
 if(f.type==='row'||f.type==='col'){const horizontal=f.type==='row',age=t-FX_TIME.charge;if(age<0){aura(x,y,U*.55,1,t/FX_TIME.charge*.5);return;}for(const direction of[-1,1]){const d=age/FX_TIME.rocketStep*U,px=x+(horizontal?d*direction:0),py=y+(horizontal?0:d*direction);if(px<-U||px>W+U||py<-U||py>W+U)continue;ctx.save();ctx.translate(px,py);ctx.rotate(horizontal?(direction>0?0:Math.PI):(direction>0?Math.PI/2:-Math.PI/2));ctx.fillStyle='#a5e9ff88';ctx.beginPath();ctx.moveTo(-8,-4);ctx.lineTo(-65,0);ctx.lineTo(-8,4);ctx.fill();ctx.restore();aura(px,py,19,1,.5);const img=images[horizontal?'rocketH':'rocketV'];if(img){ctx.save();ctx.translate(px,py);if(horizontal){const sx=direction<0?0:img.width/2;ctx.drawImage(img,sx,0,img.width/2,img.height,-20,-22,40,44);}else{const sy=direction<0?0:img.height/2;ctx.drawImage(img,0,sy,img.width,img.height/2,-22,-20,44,40);}ctx.restore();}}return;}
 if(f.type==='blast'){const age=t-FX_TIME.charge;if(age<0){ctx.save();ctx.strokeStyle='#ffe4a044';ctx.lineWidth=1;const left=Math.max(0,source%8-f.radius),top=Math.max(0,Math.floor(source/8)-f.radius),right=Math.min(8,source%8+f.radius+1),bottom=Math.min(8,Math.floor(source/8)+f.radius+1);ctx.strokeRect(left*U+2,top*U+2,(right-left)*U-4,(bottom-top)*U-4);ctx.restore();sprite(images.tnt,x,y,U*.88*(1+Math.sin(t/45)*.03),U*.94);aura(x+8,y-22,8,0,.6);return;}const q=clamp(age/500),radius=U*Math.min(f.radius+.45,4.8);if(q>=1)return;ctx.save();ctx.beginPath();const bound=U*(f.radius+.5);ctx.rect(x-bound,y-bound,bound*2,bound*2);ctx.clip();
 // شرارة مركزية وموجة واحدة. لا تفجير 12 جزءًا من كل قطعة ولا نطاق عشوائي.
 aura(x,y,radius*(.25+ease(q)*.7),0,(1-q)**2*.85);ring(x,y,radius*ease(q),(1-q)**2,0);for(let k=0;k<6;k++){const a=k*2.39996,d=radius*.6*q;ctx.fillStyle=k%2?'#a5e9ff':'#e8b36a';ctx.globalAlpha=1-q;ctx.fillRect(x+Math.cos(a)*d,y+Math.sin(a)*d+q*q*18,3,5);}ctx.globalAlpha=1;ctx.restore();return;}
 if(f.type==='fly'){const [tx,ty]=point(f.to),pose=propellerPose(t/FX_TIME.flight,tx-x,ty-y),travel=clamp(t/FX_TIME.flight),px=x+pose.x,py=y+pose.y;if(t>FX_TIME.flight){const q=clamp((t-FX_TIME.flight)/240);aura(tx,ty,U*.65,1,1-q);return;}
 ctx.save();ctx.globalAlpha=.18;ctx.fillStyle='#001326';ctx.beginPath();ctx.ellipse(px,y+pose.groundY+13,20-travel*3,5,0,0,Math.PI*2);ctx.fill();ctx.restore();
 const tilt=pose.bank*Math.PI/180,w=U*pose.scale;if(job.carry){sprite(images[job.carry],px,py+U*.43,U*.45,U*.45,tilt);ctx.save();ctx.strokeStyle='#e5e9d199';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px-6,py+13);ctx.lineTo(px-6,py+22);ctx.moveTo(px+6,py+13);ctx.lineTo(px+6,py+22);ctx.stroke();ctx.restore();}sprite(images.body,px,py,w,w*301/331,tilt);ctx.save();ctx.translate(px,py-U*.21);ctx.rotate(tilt);ctx.scale(Math.cos(t/(t<150?65:23)),1);sprite(images.rotor,0,U*.21,w,w*301/331);ctx.restore();if(t<220)ring(x,y+12,U*(.25+t/300),.3,1);return;}
 if(f.type==='zap'){const list=zapTargets(f),release=zapRelease(f),n=Math.min(list.length,Math.max(0,Math.floor((t-FX_TIME.charge)/FX_TIME.zapStep))),pulse=.5+.5*Math.sin(t/170);if(t<release){if(n>(job.marked||0)){job.marked=n;sound.play('zapTick');}for(let k=0;k<5;k++){const a=t/500+k*Math.PI*2/5;aura(x+Math.cos(a)*18,y+Math.sin(a)*18,24,k,.38);}sprite(images.light,x,y,U*(.9+pulse*.035),U*(.9+pulse*.035),Math.sin(t/300)*.035);for(let k=0;k<n;k++){const[tx,ty]=point(list[k]);aura(tx,ty,U*.45,k,.25+pulse*.1);ring(tx,ty,U*.38,.7,k);lightning(x,y,tx,ty,t+k*11,k,k>=n-2?.7:.25);}if(t>=FX_TIME.charge&&n<list.length){const[tx,ty]=point(list[n]);lightning(x,y,tx,ty,t,n,1,((t-FX_TIME.charge)%FX_TIME.zapStep)/FX_TIME.zapStep);}}else{const q=clamp((t-release)/200);for(let k=0;k<list.length;k++){const[tx,ty]=point(list[k]);aura(tx,ty,U*.6,k,1-q);}aura(x,y,U,2,1-q);}return;}
 if(f.type==='create'&&t<500){ring(x,y,U*.5*ease(t/400),1-t/500,0);}
}
let game,scene,example,before,selected=null,busy=false,slow=false,epoch=0,raf=0,resolveFrame=null,seed=8317,cascades=0;
function snapshot(){game.snap([],'state');return game.takeFrames().at(-1);}
function drawStatic(){ctx.clearRect(0,0,W,W);ctx.drawImage(base,0,0);before.cells.forEach((c,i)=>{const[x,y]=point(i);piece(c.piece,x,y);});if(selected!==null){const[x,y]=point(selected);ring(x,y,U*.43,1,0);}}
function controls(){ $('#play').disabled=busy;$('#scene').disabled=busy;$('#slow').disabled=busy;document.querySelectorAll('.asset,#audio-tests button').forEach(b=>b.disabled=busy);}
function setScene(id){clearTimeout(auditionTimer);auditionStop?.();auditionStop=null;sound.stopAll();epoch++;cancelAnimationFrame(raf);if(resolveFrame){resolveFrame(false);resolveFrame=null;}busy=false;const data=createPreviewScene(id,seed);({game,scene}=data);example=data.move;before=snapshot();selected=null;cascades=0;$('#name').textContent=scene.name;$('#description').textContent=scene.description;$('#phase').textContent='جاهز — جرّب السحب أو المثال';$('#moves').textContent=`الحركات: ${game.moves}`;$('#detail').textContent='المساعدات بحجم خلية اللوحة';$('#progress').style.width='0%';$('#scene').value=id;controls();drawStatic();}
function animateFrame(frame,token){const old=before,plan=planFrame(frame.fx),next=new Map(frame.cells.flatMap((c,i)=>c.piece?[[c.piece.id,{p:c.piece,i}]]:[])),prev=new Map(old.cells.flatMap((c,i)=>c.piece?[[c.piece.id,{p:c.piece,i}]]:[]));const effects=plan.scheduled.length>0;
 const creates=[...next.values()].filter(item=>prev.has(item.p.id)&&item.p.special!==prev.get(item.p.id).p.special&&item.p.special);
 const time=frame.kind==='swap'?230:frame.kind==='fall'?460:frame.kind==='shuffle'?440:frame.kind==='transform'?Math.max(440,plan.duration+370):frame.kind==='clear'?Math.max(creates.length?420:230,plan.duration+260):effects?plan.duration+270:35;
 const start=performance.now();return new Promise(resolve=>{resolveFrame=resolve;function draw(now){if(token!==epoch){resolveFrame=null;resolve(false);return;}const t=Math.min(time,(now-start)*(slow ? .5 : 1));ctx.clearRect(0,0,W,W);ctx.drawImage(base,0,0);
 if(['swap','fall','shuffle'].includes(frame.kind)){for(const[id,item]of next){const previous=prev.get(id),from=previous?.i??item.i-24,[x,y]=point(item.i);let fx=x,fy=y;if(previous||frame.kind==='fall'){const[sx,sy]=point(((from%8)+8)%8+Math.floor(from/8)*8);const q=frame.kind==='fall'?clamp(t/390)**1.6:ease(t/time);fx=sx+(x-sx)*q;fy=sy+(y-sy)*q;if(frame.kind==='fall'&&t>390)fy+=Math.sin(clamp((t-390)/70)*Math.PI)*2;}piece(item.p,fx,fy,frame.kind==='fall'&&t>390?1+Math.sin(clamp((t-390)/70)*Math.PI)*.035:1);}}
 else{for(const[id,item]of prev){const after=next.get(id),[x,y]=point(item.i);if(after){const hit=plan.hits.get(item.i)??(creates.length?70:FX_TIME.charge);if(after.p.special!==item.p.special){const q=clamp((t-hit)/240);piece(item.p,x,y,1-q*.4,1-q);piece(after.p,x,y,.7+q*.3,q);if(q>0&&q<1)ring(x,y,U*.46,1-q,0);}else piece(after.p,x,y);}else{let hit=plan.hits.get(item.i)??(effects?FX_TIME.charge:0);const launch=plan.scheduled.find(j=>j.fx.type==='fly'&&j.fx.from===item.i);const nova=plan.scheduled.some(j=>j.nova);if(launch||(nova&&item.p.special==='light'))continue;const gather=creates.filter(c=>c.p.color===item.p.color).sort((a,b)=>Math.abs(a.i-item.i)-Math.abs(b.i-item.i))[0];
 if(gather&&!plan.impacts.has(item.i)){const[tx,ty]=point(gather.i),q=ease(t/230);piece(item.p,x+(tx-x)*q,y+(ty-y)*q,1-q*.7,1-q);}
 else{const impact=plan.impacts.get(item.i),q=(t-hit)/(impact?.type==='blast'?145:effects?220:190);shatter(item.p,item.i,q,impact);}}}
 for(const[id,item]of next)if(!prev.has(id)){const[x,y]=point(item.i);piece(item.p,x,y,ease(t/230));}}
 for(const job of plan.scheduled)effectDraw(job,t-job.start);
 $('#progress').style.width=`${t/time*100}%`;
 if(t<time){raf=requestAnimationFrame(draw);}else{before=frame;resolveFrame=null;resolve(true);}}
 raf=requestAnimationFrame(draw);});}
async function move(a,b){if(busy)return;selected=null;const old=before;let valid=false;try{valid=game.swap(a,b);}catch(e){$('#phase').textContent='تعذر تنفيذ الحركة';console.error(e);return;}if(!valid){
 $('#phase').textContent='لا يوجد تطابق — عودة القطعتين';busy=true;controls();const token=epoch,start=performance.now();
 await new Promise(resolve=>{resolveFrame=resolve;function bounce(now){if(token!==epoch){resolveFrame=null;resolve(false);return;}const q=clamp((now-start)/(slow?520:260)),offset=Math.sin(q*Math.PI)*.3;ctx.clearRect(0,0,W,W);ctx.drawImage(base,0,0);before.cells.forEach((cell,i)=>{let[x,y]=point(i);if(i===a||i===b){const[fromX,fromY]=point(i),[toX,toY]=point(i===a?b:a);x=fromX+(toX-fromX)*offset;y=fromY+(toY-fromY)*offset;}piece(cell.piece,x,y);});if(q<1)raf=requestAnimationFrame(bounce);else{resolveFrame=null;resolve(true);}}raf=requestAnimationFrame(bounce);});
 if(token===epoch){busy=false;controls();drawStatic();}return;
 }
 sound.play('swap');busy=true;controls();const token=epoch,frames=game.takeFrames();before=old;for(const frame of frames){if(frame.kind==='clear'){cascades++;if(cascades>1)sound.play('combo',{volume:.7});}$('#phase').textContent=frame.kind==='swap'?'تبديل واندماج':frame.kind==='transform'?'تحديد ثم تحويل إلى مساعدات':frame.kind==='fall'?'سقوط وارتداد هادئ':frame.fx.some(f=>f.type==='blast'&&f.radius>=8)?'كرتا الضوء — موجة تنظيف اللوحة':frame.fx.some(f=>f.type==='fly')?'إقلاع المروحة وإصابة الهدف':frame.fx.some(f=>f.type==='zap')?'شحن كهربائي ثم تفريغ':frame.kind==='clear'?'كسر متزامن مع الإصابة':'استقرار اللوحة';if(frame.kind==='clear'&&!frame.fx.some(f=>['blast','zap','row','col','fly'].includes(f.type)))sound.play('match');if(!await animateFrame(frame,token))return;if(frame.kind==='fall')sound.play('land');}
 if(token!==epoch)return;busy=false;$('#moves').textContent=`الحركات: ${game.moves}`;$('#detail').textContent=`سلاسل المطابقة: ${cascades}`;$('#phase').textContent='جاهز — يمكنك متابعة اللعب';controls();drawStatic();}
let pointer=null;function cellAt(e){const r=canvas.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*8),y=Math.floor((e.clientY-r.top)/r.height*8);return x>=0&&x<8&&y>=0&&y<8?y*8+x:null;}
canvas.addEventListener('pointerdown',e=>{if(busy)return;const i=cellAt(e);if(i===null)return;pointer={i,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointerup',e=>{if(!pointer||busy)return;const down=pointer;pointer=null;const i=cellAt(e);if(i===null)return;const distance=Math.hypot(e.clientX-down.x,e.clientY-down.y);if(distance>12&&i!==down.i){if(game.adjacent(down.i,i))move(down.i,i);return;}if(selected===i&&game.cells[i].piece?.special){move(i,i);return;}if(selected!==null&&game.adjacent(selected,i)){move(selected,i);return;}selected=i;drawStatic();});canvas.addEventListener('pointercancel',()=>{pointer=null;});
for(const[group,title]of [['play','اللعب العادي'],['single','كل مساعدة منفردة'],['combo','كل تركيبات الدمج']]){const g=document.createElement('optgroup');g.label=title;for(const s of PREVIEW_SCENES.filter(s=>s.group===group)){const option=document.createElement('option');option.value=s.id;option.textContent=s.name;g.append(option);}$('#scene').append(g);}
for(const[key,name]of PREVIEW_HELPERS){const b=document.createElement('button');b.className='asset';const img=document.createElement('img');img.src=`assets/${files[key]}`;img.alt='';b.append(img,document.createTextNode(name));b.onclick=()=>setScene(key);$('.choices').append(b);}
$('#scene').onchange=()=>setScene($('#scene').value);$('#play').onclick=()=>{setScene(scene.id);move(...example);};$('#reset').onclick=()=>setScene(scene.id);$('#slow').onclick=()=>{slow=!slow;$('#slow').setAttribute('aria-pressed',String(slow));};
document.addEventListener('visibilitychange',()=>{if(document.hidden){setScene(scene.id);$('#phase').textContent='أعيد ضبط المختبر عند إخفاء الصفحة';}});
let auditionStop=null,auditionTimer=0;
for(const [name,title] of [['match','تكسير المطابقة'],['crack','تشقق الجليد'],['blast','الانفجار'],['rocket','اندفاع الصاروخ'],['rotor','المروحة'],['zap','الكهرباء'],['lightBurst','تفريغ الضوء'],['create','تكوين مساعدة'],['land','هبوط القطع'],['win','الفوز'],['lose','نهاية المحاولات'],['reward','المكافأة']]){
 const button=document.createElement('button');button.type='button';button.textContent=title;
 button.onclick=()=>{if(busy)return;clearTimeout(auditionTimer);auditionStop?.();sound.stopAll();
  if(name==='rotor'){sound.play('propellerStart');auditionStop=sound.startLoop('audition-rotor');auditionTimer=setTimeout(()=>{auditionStop?.();sound.play('propellerStop');},1400);}
  else sound.play(name);
 };$('#audio-tests').append(button);
}
$('#sfx-volume').oninput=e=>sound.setVolume(Number(e.target.value)/100);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(auditionTimer);auditionStop?.();}});
sound.preload();setScene('normal');
// حالة قراءة فقط لاختبارات السيناريوهات في المتصفح.
window.previewLab={get busy(){return busy;},get game(){return game;},get frame(){return before;},setScene,play:()=>move(...example)};
