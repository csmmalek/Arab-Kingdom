// الصاروخ وTNT في سطح رسم واحد: لا عقد DOM/مؤقتات لكل خلية أو شظية.
import { FX_TIME } from './fx-timeline.js';
const cache = new Map();
function image(src) {
  if (!cache.has(src)) { const img = new Image(); img.src = src; cache.set(src, img); }
  return cache.get(src);
}
export function heroCanvas(layer, size = 8) {
  const canvas = document.createElement('canvas'); canvas.className = 'hero-canvas'; canvas.setAttribute('aria-hidden', 'true');
  layer.append(canvas);
  const ctx = canvas.getContext('2d', { alpha: true });
  const rocketArt = image('assets/match3_gems/rocket.webp');
  const blastArt = [0, 1, 2].map(i => image(`assets/relics/fx/explosion_${i}.webp`));
  let jobs = [], raf = 0, width = 1, height = 1, dead = false, pausedAt = 0;
  const clamp = n => Math.max(0, Math.min(1, n));
  function measure() {
    const rect = layer.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    width = rect.width || 320; height = rect.height || width;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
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
      ctx.save(); ctx.translate(px, py); ctx.rotate((horizontal ? (direction > 0 ? 45 : -135) : (direction > 0 ? 135 : -45)) * Math.PI / 180);
      if (rocketArt.complete && rocketArt.naturalWidth) ctx.drawImage(rocketArt, -unit * .55, -unit * .55, unit * 1.1, unit * 1.1);
      ctx.restore();
    }
  }
  function blast(job, elapsed) {
    const [x, y] = point(job.fx.cell), unit = width / size;
    if (elapsed < FX_TIME.charge) { glow(x, y, unit * .65, elapsed / FX_TIME.charge * .7); return; }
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
    ctx.globalAlpha = 1;
  }
  function tick(now) {
    raf = 0; if (dead || pausedAt) return;
    ctx.clearRect(0, 0, width, height);
    jobs = jobs.filter(job => now - job.at < job.duration);
    for (const job of jobs) { if (job.fx.type === 'blast') blast(job, now - job.at); else rocket(job, now - job.at); }
    if (jobs.length) raf = requestAnimationFrame(tick);
  }
  return {
    emit(fx) {
      if (dead || !ctx) return;
      measure();
      // التجميع الكثير لا يحجب الصاروخ الأساسي ولا يراكم صور الانفجار بلا حدود.
      if (jobs.length >= 24) jobs.shift();
      jobs.push({ fx, at: performance.now(), duration: fx.type === 'blast' ? FX_TIME.charge + 650 : FX_TIME.charge + (size + 1) * FX_TIME.rocketStep });
      if (!raf && !pausedAt) raf = requestAnimationFrame(tick);
    },
    pause() { if (!pausedAt) { pausedAt = performance.now(); cancelAnimationFrame(raf); raf = 0; } },
    resume() { if (!pausedAt || dead) return; const delta = performance.now() - pausedAt; jobs.forEach(job => { job.at += delta; }); pausedAt = 0; if (jobs.length && !raf) raf = requestAnimationFrame(tick); },
    dispose() { dead = true; cancelAnimationFrame(raf); jobs = []; canvas.remove(); },
  };
}
