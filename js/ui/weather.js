// خلفية القصر المتحركة (فيديو) + تساقط الثلج (Canvas خفيف)
import { db } from './store.js';
import { animOn, isLowPower } from './prefs.js';

let mounted = false;
let video = null;
let canvas = null;
let ctx = null;
let raf = 0;
let flakes = [];
let size = { w: 0, h: 0, dpr: 1 };
let last = 0;
let paused = false;

const density = () => {
  if (!animOn() || isLowPower()) return 0;
  return { low: 26, medium: 60, high: 110 }[db.settings.quality] || 70;
};
const maxDpr = () => Math.min(2, window.devicePixelRatio || 1);

function makeFlake(initial = false) {
  const r = Math.random();
  return {
    x: Math.random() * size.w,
    y: initial ? Math.random() * size.h : -8 - Math.random() * 30,
    r: 1.1 + Math.random() * 2.4,
    vy: 16 + Math.random() * 42,
    vx: -8 + Math.random() * 16,
    a: .25 + Math.random() * .55,
    wob: Math.random() * Math.PI * 2,
    wobSpeed: .5 + Math.random() * 1.4,
    gold: r > .86,
  };
}

function resize() {
  if (!canvas) return;
  const app = document.getElementById('app');
  const box = app?.getBoundingClientRect();
  size.w = Math.max(1, Math.round(box?.width || window.innerWidth));
  size.h = Math.max(1, Math.round(box?.height || window.innerHeight));
  size.dpr = maxDpr();
  canvas.width = Math.round(size.w * size.dpr);
  canvas.height = Math.round(size.h * size.dpr);
  canvas.style.width = `${size.w}px`;
  canvas.style.height = `${size.h}px`;
  ctx?.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  const want = density();
  flakes = Array.from({ length: want }, () => makeFlake(true));
}

function tick(t) {
  raf = requestAnimationFrame(tick);
  if (paused || !ctx) return;
  const budget = db.settings.fps === 30 ? 33 : 16;
  if (t - last < budget) return;
  const dt = Math.min(.05, (t - (last || t)) / 1000);
  last = t;
  ctx.clearRect(0, 0, size.w, size.h);
  const want = density();
  if (flakes.length > want) flakes.length = want;
  while (flakes.length < want) flakes.push(makeFlake());
  for (const f of flakes) {
    f.wob += f.wobSpeed * dt;
    f.y += f.vy * dt;
    f.x += (f.vx + Math.sin(f.wob) * 10) * dt;
    if (f.y - f.r > size.h + 6) Object.assign(f, makeFlake());
    if (f.x < -6) f.x = size.w + 6;
    if (f.x > size.w + 6) f.x = -6;
    ctx.beginPath();
    ctx.fillStyle = f.gold ? `rgba(251,191,36,${f.a})` : `rgba(224,242,254,${f.a})`;
    ctx.shadowColor = f.gold ? 'rgba(251,191,36,.55)' : 'rgba(125,211,252,.5)';
    ctx.shadowBlur = 4;
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
}

function syncPlayback() {
  if (!video) return;
  const on = animOn() && !db.settings.power;
  document.documentElement.dataset.weather = on ? 'on' : 'off';
  if (on) { try { video.play()?.catch?.(() => {}); } catch { /* تجاهل */ } }
  else video.pause();
  if (on) { paused = false; } else { paused = true; if (ctx) ctx.clearRect(0, 0, size.w, size.h); }
}

export function mountWeather() {
  if (mounted || document.getElementById('weather')) return;
  mounted = true;
  const app = document.getElementById('app');
  if (!app) return;

  const layer = document.createElement('div');
  layer.id = 'weather';
  layer.setAttribute('aria-hidden', 'true');
  video = document.createElement('video');
  video.className = 'weather-video';
  video.src = 'icy_castle_snowstorm.mp4';
  video.poster = 'assets/full_screens/lobby_castle.webp';
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.autoplay = true;
  video.preload = 'auto';
  layer.append(video, Object.assign(document.createElement('div'), { className: 'weather-veil' }));
  app.prepend(layer);

  canvas = document.createElement('canvas');
  canvas.id = 'snowfall';
  canvas.setAttribute('aria-hidden', 'true');
  app.insertBefore(canvas, document.getElementById('modals'));
  try { ctx = canvas.getContext('2d', { alpha: true }); } catch { ctx = null; }

  resize();
  syncPlayback();
  raf = requestAnimationFrame(tick);

  addEventListener('resize', resize, { passive: true });
  addEventListener('orientationchange', resize, { passive: true });
  document.addEventListener('visibilitychange', () => {
    paused = document.hidden || !animOn() || db.settings.power;
    if (!document.hidden) { last = 0; syncPlayback(); }
  });
  // بعض المتصفحات تمنع التشغيل التلقائي حتى أول لمسة
  addEventListener('pointerdown', () => { if (animOn() && !db.settings.power && video.paused) { try { video.play()?.catch?.(() => {}); } catch { /* تجاهل */ } } }, { once: true });
  document.addEventListener('prefs:update', () => { resize(); syncPlayback(); });
}
