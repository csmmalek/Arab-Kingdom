import {A} from './dom.js';
// الصاروخ وTNT في سطح رسم واحد: لا عقد DOM/مؤقتات لكل خلية أو شظية.
import {visibleFxJobs} from '../core/fx-render-budget.js';
import { frameBudget, isLowPower, prefs } from './prefs.js';
import { FX_TIME, zapTargets, zapRelease, zapPulse } from './fx-timeline.js';
const cache = new Map();
function image(src) {
  if(src.startsWith('assets/new-boosters/'))src=A(src.slice('assets/'.length));
  if (!cache.has(src)) {
    const img = new Image(); img.decoding = 'async';
    if (src.includes('/explosion_')) {
      // فك WebP وتحجيمه مرة خارج حلقة الرسم، بدل رفع صور كبيرة عند أول انفجار.
      const texture = document.createElement('canvas'); texture.width = texture.height = 256;
      texture.complete = false; texture.naturalWidth = 0;
      img.onload = async () => {
        try { await img.decode(); } catch { /* onload already succeeded */ }
        texture.getContext('2d').drawImage(img, 0, 0, 256, 256);
        texture.naturalWidth = 256; texture.complete = true;
      };
      cache.set(src, texture);
    } else cache.set(src, img);
    img.src = src;
  }
  return cache.get(src);
}
export function warmHeroAssets() {
  for (const file of ['rocket-h.webp','rocket-v.webp','light.webp','propeller.webp']) image(`assets/new-boosters/${file}`);
  for (let i = 0; i < 3; i++) image(`assets/relics/fx/explosion_${i}.webp`);
}
export function heroCanvas(layer, size = 8) {
  const canvas = document.createElement('canvas'); canvas.className = 'hero-canvas'; canvas.setAttribute('aria-hidden', 'true');
  layer.append(canvas);
  const ctx = canvas.getContext('2d', { alpha: true });
  const orbArt = image('assets/new-boosters/light.webp');
  const rocketH = image('assets/new-boosters/rocket-h.webp');
  const rocketV = image('assets/new-boosters/rocket-v.webp');
  const blastArt = [0, 1, 2].map(i => image(`assets/relics/fx/explosion_${i}.webp`));
  let jobs = [], raf = 0, width = 1, height = 1, dead = false, pausedAt = 0, sizeDirty = true, lastDraw = 0;
  const clamp = n => Math.max(0, Math.min(1, n));
  function measure(rect) {
    if (!rect && !sizeDirty) return;
    rect ||= layer.getBoundingClientRect();
    const cap = isLowPower() ? 1 : prefs().quality === 'medium' ? 1.25 : 1.5;
    const dpr = Math.min(devicePixelRatio || 1, cap);
    width = rect.width || 320; height = rect.height || width;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);sizeDirty=false;
  }
  // No layout read for every spark in a cascade. ResizeObserver supplies the
  // content size without forcing style/layout after each DOM mutation.
  const invalidateSize=()=>{sizeDirty=true;};
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
    if(!dead&&ctx&&entries[0]?.contentRect.width)measure(entries[0].contentRect);
  }):null;
  observer?.observe(layer);
  addEventListener('resize',invalidateSize,{passive:true});
  document.addEventListener('prefs:update',invalidateSize);
  const point = cell => [((cell % size) + .5) * width / size, (Math.floor(cell / size) + .5) * height / size];
  // القوام تُرسم مرة واحدة، لا يُنشأ gradient كبير لكل إطار طيران.
  const glowTexture = document.createElement('canvas'); glowTexture.width = glowTexture.height = 96;
  const gc = glowTexture.getContext('2d');
  const gradient = gc.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, '#fffad5'); gradient.addColorStop(.35, '#ffb236aa'); gradient.addColorStop(1, '#ff8a1400');
  gc.fillStyle = gradient; gc.fillRect(0, 0, 96, 96);
  const trailTexture = document.createElement('canvas'); trailTexture.width = 128; trailTexture.height = 12;
  const tc = trailTexture.getContext('2d'), trailGradient = tc.createLinearGradient(0, 0, 128, 0);
  trailGradient.addColorStop(0, '#65c1ff00'); trailGradient.addColorStop(.7, '#ffb53d80'); trailGradient.addColorStop(1, '#fffddbfa');
  tc.fillStyle = trailGradient; tc.fillRect(0, 0, 128, 12);
  function glow(x, y, r, opacity) {
    if (r <= 0 || opacity <= 0) return;
    ctx.globalAlpha = opacity; ctx.drawImage(glowTexture, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1;
  }
  function rocket(job, elapsed) {
    const f = job.fx, horizontal = f.type === 'row';
    const origin = f.from ?? (horizontal ? f.r * size + 3 : 3 * size + f.c);
    const [x, y] = point(origin), unit = (horizontal ? width : height) / size;
    if (elapsed < FX_TIME.charge) {
      glow(x, y, unit * (.25 + elapsed / FX_TIME.charge * .35), .55); return;
    }
    const age = elapsed - FX_TIME.charge, distance = age / FX_TIME.rocketStep * unit;
    for (const direction of [-1, 1]) {
      const px = x + (horizontal ? direction * distance : 0), py = y + (horizontal ? 0 : direction * distance);
      if (px < -unit || px > width + unit || py < -unit || py > height + unit) continue;
      const tail = Math.min(distance, unit * 2.3);
      if (tail > .1) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(horizontal ? (direction > 0 ? 0 : Math.PI) : (direction > 0 ? Math.PI / 2 : -Math.PI / 2));
        ctx.drawImage(trailTexture, -tail, -unit * .075, tail, unit * .15); ctx.restore();
      }
      glow(px, py, unit * .55, .5, true);
      const rocketArt = horizontal ? rocketH : rocketV;
      ctx.save(); ctx.translate(px, py);
      if (rocketArt.complete && rocketArt.naturalWidth) {
        // Each approved sprite contains both halves; send only the leading half.
        if (horizontal) ctx.drawImage(rocketArt, direction < 0 ? 0 : rocketArt.width / 2, 0,
          rocketArt.width / 2, rocketArt.height, -unit*.34, -unit*.37, unit*.68, unit*.74);
        else ctx.drawImage(rocketArt, 0, direction < 0 ? 0 : rocketArt.height / 2,
          rocketArt.width, rocketArt.height / 2, -unit*.37, -unit*.34, unit*.74, unit*.68);
      }
      ctx.restore();
    }
  }
  function blast(job, elapsed) {
    const [x, y] = point(job.fx.cell), unit = width / size;
    if (elapsed < FX_TIME.charge) { glow(x, y, unit * .65, elapsed / FX_TIME.charge * .7); return; }
    ctx.save();ctx.beginPath();
    const bound=unit*(job.fx.radius+.5);
    ctx.rect(x-bound,y-bound,bound*2,bound*2);ctx.clip();
    const age = elapsed - FX_TIME.charge, t = clamp(age / 620);
    const radius = unit * (job.fx.radius + .6);
    // دفعة ضوء قصيرة، ثم كرة نار تتوسع بسرعة وتتلاشى بدل ثلاث صور ضخمة فوق بعضها.
    glow(x, y, radius * (.2 + Math.min(1, t * 4)), Math.pow(1 - t, 3) * .95, true);
    const sequence = clamp(age / 400) * 2;
    for (let i = 0; i < blastArt.length; i++) {
      const alpha = Math.max(0, 1 - Math.abs(sequence - i)) * Math.pow(1 - t, .65);
      const art = blastArt[i]; if (!alpha || !art.complete || !art.naturalWidth) continue;
      const diameter = radius * (1 + (1 - Math.pow(1 - t, 3)) * 1.3);
      ctx.globalAlpha = alpha; ctx.drawImage(art, x - diameter / 2, y - diameter / 2, diameter, diameter);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = `rgba(255,225,161,${Math.pow(1 - t, 2) * .8})`; ctx.lineWidth = unit * .04;
    ctx.beginPath(); ctx.arc(x, y, radius * (1 - Math.pow(1 - t, 3)), 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const a = i * 2.39996, d = radius * (0.2 + i % 3 * .07) * t * 3;
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d + unit * t * t * .7;
      ctx.globalAlpha = Math.pow(1 - t, 1.5); ctx.fillStyle = i % 2 ? '#ffc761' : '#ffeec3';
      ctx.fillRect(px, py, unit * .045, unit * .045);
    }
    ctx.globalAlpha = 1;ctx.restore();
  }
  function nova(job, elapsed) {
    const [x,y] = point(job.fx.cell), unit = width/size;
    if (elapsed < FX_TIME.novaCharge) {
      const q = elapsed/FX_TIME.novaCharge, radius = unit*.48*(1-q);
      glow(x,y,unit*(.6+q*.6),.5);
      if (orbArt.complete && orbArt.naturalWidth) for (let k=0;k<2;k++) {
        const angle=elapsed/160+k*Math.PI;
        ctx.drawImage(orbArt,x+Math.cos(angle)*radius-unit*.43,y+Math.sin(angle)*radius*.5-unit*.43,unit*.86,unit*.86);
      }
      return;
    }
    const q=clamp((elapsed-FX_TIME.novaCharge)/520), radius=Math.hypot(width,height)*(1-(1-q)**3);
    glow(x,y,width*(.3+q), (1-q)*.55);
    ctx.strokeStyle=`rgba(164,232,255,${1-q})`;ctx.lineWidth=unit*.045;
    ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.stroke();
  }
  function lightning(x,y,tx,ty,elapsed,color,reach,opacity=1) {
    const dx=(tx-x)*reach,dy=(ty-y)*reach,d=Math.hypot(dx,dy);
    if(d<1)return;
    const nx=-dy/d,ny=dx/d,n=Math.max(5,Math.ceil(d/18));
    for(let pass=0;pass<3;pass++) {
      ctx.strokeStyle=pass===2?'#f9ffff':color;ctx.globalAlpha=(pass===0?.16:pass===1?.85:1)*opacity;ctx.lineWidth=(pass===0?12:pass===1?5:1.8)*Math.max(.8,width/400);
      ctx.beginPath();
      for(let j=0;j<=n;j++) {
        const q=j/n,v=j===0||j===n?0:Math.sin(j*17.3+Math.floor(elapsed/90)*7.2)*Math.sin(q*Math.PI)*10;
        const px=x+dx*q+nx*v,py=y+dy*q+ny*v;
        if(j===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
      }
      ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  let redOrb=null;
  function lightArt(powered){
    if(!powered||!orbArt.complete||!orbArt.naturalWidth)return orbArt;
    if(!redOrb){redOrb=document.createElement('canvas');redOrb.width=redOrb.height=128;const g=redOrb.getContext('2d');g.drawImage(orbArt,0,0,128,128);g.globalCompositeOperation='source-atop';g.fillStyle='rgba(205,20,120,.75)';g.fillRect(0,0,128,128);}
    return redOrb;
  }
  function zap(job, elapsed) {
    const f = job.fx, targets = job.targets, release = job.release;
    const [x, y] = point(f.from), unit = width / size;
    const colors = ['#ffcf68', '#a4e8ff', '#d2b2ff', '#8ff0b9', '#ff9aac'];
    if (elapsed < release) {
      if (orbArt.complete && orbArt.naturalWidth) {
        const scale = 1.04 + Math.sin(elapsed / 140) * .045;
        ctx.drawImage(lightArt(f.powered), x-unit*scale*.6, y-unit*scale*.6, unit*scale*1.2, unit*scale*1.2);
      }
      const pulse=zapPulse(f,elapsed);
      if(pulse){
        const [tx,ty]=point(pulse.target),color=colors[pulse.index%colors.length];
        ctx.save();ctx.globalAlpha=pulse.opacity;
        lightning(x,y,tx,ty,elapsed,color,pulse.reach,pulse.opacity);
        const hx=x+(tx-x)*pulse.reach,hy=y+(ty-y)*pulse.reach;
        glow(hx,hy,unit*.16,pulse.opacity*.9);ctx.restore();
      }
    } else {
      const t = clamp((elapsed-release)/260);
      for (const cell of targets) { const [tx,ty]=point(cell); glow(tx,ty,unit*(.25+t*.5),1-t); }
      glow(x,y,unit*(.4+t),1-t);
    }
  }
  function matchBurst(job,elapsed){
    const t=clamp(elapsed/340),[x,y]=point(job.fx.cell),unit=width/size;
    ctx.globalAlpha=(1-t)*(1-t);ctx.strokeStyle=job.fx.color||'#ffe9a3';ctx.lineWidth=unit*.035;
    ctx.beginPath();ctx.arc(x,y,unit*(.12+t*.38),0,Math.PI*2);ctx.stroke();
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+job.fx.cell*.7,d=unit*(.1+t*.55),r=unit*.065*(1-t);
      const px=x+Math.cos(a)*d,py=y+Math.sin(a)*d+unit*t*t*.12;
      ctx.fillStyle=i%2?(job.fx.color||'#ffe9a3'):'#fff5df';
      ctx.beginPath();ctx.moveTo(px,py-r*1.6);ctx.lineTo(px+r,py);ctx.lineTo(px,py+r*1.6);ctx.lineTo(px-r,py);ctx.closePath();ctx.fill();
    }ctx.globalAlpha=1;
  }
  function tick(now) {
    raf = 0; if (dead || pausedAt) return;
    if(lastDraw && now-lastDraw < frameBudget()-1){raf=requestAnimationFrame(tick);return;}
    lastDraw=now;measure();
    ctx.clearRect(0, 0, width, height);
    jobs = jobs.filter(job => now - job.at < job.duration);
    for (const job of visibleFxJobs(jobs,isLowPower())) { if(job.fx.type==='match')matchBurst(job,now-job.at);else if (job.fx.type === 'blast') { if(job.fx.radius >= size) nova(job,now-job.at); else blast(job, now - job.at); } else if (job.fx.type === 'zap') zap(job, now - job.at); else rocket(job, now - job.at); }
    if (jobs.length) raf = requestAnimationFrame(tick);
  }
  return {
    emit(fx) {
      if (dead || !ctx) return;
      measure();
      // التجميع الكثير لا يحجب الصاروخ الأساسي ولا يراكم صور الانفجار بلا حدود.
      const cap=isLowPower()?8:prefs().quality==='medium'?16:24;
      if(jobs.length>=cap){const ambient=jobs.findIndex(job=>job.fx.type==='match');if(ambient>=0)jobs.splice(ambient,1);else if(fx.type==='match')return;else jobs.shift();}
      jobs.push({ fx, targets: fx.type === 'zap' ? zapTargets(fx) : null, release: fx.type === 'zap' ? zapRelease(fx) : 0, at: performance.now(), duration: fx.type === 'match' ? 340 : fx.type === 'zap' ? zapRelease(fx) + 270 : fx.type === 'blast' ? (fx.radius >= size ? FX_TIME.novaCharge : FX_TIME.charge) + 650 : FX_TIME.charge + (size + 1) * FX_TIME.rocketStep });
      if (!raf && !pausedAt) raf = requestAnimationFrame(tick);
    },
    pause() { if (!pausedAt) { pausedAt = performance.now(); cancelAnimationFrame(raf); raf = 0; } },
    resume() { if (!pausedAt || dead) return; const delta = performance.now() - pausedAt; jobs.forEach(job => { job.at += delta; }); pausedAt = 0; if (jobs.length && !raf) raf = requestAnimationFrame(tick); },
    dispose() { dead = true; cancelAnimationFrame(raf);observer?.disconnect();removeEventListener('resize',invalidateSize);document.removeEventListener('prefs:update',invalidateSize);jobs = []; canvas.remove(); },
  };
}
