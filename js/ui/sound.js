// مدير الصوت: روابط خارجية مع بديل مولّد (WebAudio) عند فشل الشبكة
import { SOUNDS } from '../config/sounds.js';
import { db, save, log } from './store.js';

const TONES = { click: [660, .05], swap: [420, .07], match: [880, .1], create: [1040, .18], rocket: [300, .25], blast: [110, .35], crack: [1500, .08], win: [784, .6], lose: [196, .6] };
const MUSIC_VOLUME = .35;
const FADE_MS = 900;

class SoundManager {
  cache = new Map();
  last = {};
  ctx = null;
  music = null;
  musicFailed = false;
  fadeTimer = 0;
  constructor() {
    // التشغيل التلقائي محجوب في المتصفحات قبل أول تفاعل من المستخدم:
    // نعيد المحاولة بهدوء مع كل نقرة/لمسة حتى تبدأ الموسيقى.
    const retry = () => { if (this.wanted() && this.music?.paused) this.syncMusic(); };
    for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, retry, { passive: true });
  }
  wanted() { return !!db.settings.music && !!SOUNDS.music && !this.musicFailed; }
  load(name) {
    const url = SOUNDS[name];
    if (!url) return null;
    let e = this.cache.get(url);
    if (!e) {
      e = { audio: new Audio(), failed: false };
      e.audio.preload = 'auto';
      e.audio.addEventListener('error', () => { e.failed = true; log(`sound failed: ${name}`); });
      e.audio.src = url;
      this.cache.set(url, e);
    }
    return e;
  }
  preload() { Object.keys(TONES).forEach((n) => this.load(n)); }
  play(name) {
    if (!db.settings.sfx) return;
    const now = performance.now();
    if (now - (this.last[name] || 0) < 60) return;
    this.last[name] = now;
    const e = this.load(name);
    if (e && !e.failed && e.audio.readyState >= 2) {
      const a = e.audio.cloneNode();
      a.volume = 0.6;
      a.play().catch(() => this.synth(name));
    } else this.synth(name);
  }
  synth(name) {
    try {
      const [freq, dur] = TONES[name] || TONES.click;
      this.ctx ||= new AudioContext();
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime;
      o.type = name === 'blast' ? 'sawtooth' : 'sine';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * (name === 'lose' || name === 'blast' ? .5 : 1.5), t + dur);
      g.gain.setValueAtTime(.12, t);
      g.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start(t); o.stop(t + dur);
    } catch { /* لا صوت */ }
  }
  /** تلاشي تدريجي إلى مستوى الصوت المطلوب ثم إيقاف عند الصفر */
  fadeTo(target, done) {
    clearInterval(this.fadeTimer);
    const a = this.music;
    if (!a) return done?.();
    const from = a.volume, started = performance.now();
    this.fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - started) / FADE_MS);
      a.volume = from + (target - from) * k;
      if (k >= 1) { clearInterval(this.fadeTimer); done?.(); }
    }, 50);
  }
  syncMusic() {
    if (!this.wanted()) {
      if (this.music && !this.music.paused) this.fadeTo(0, () => this.music?.pause());
      return;
    }
    if (!this.music) {
      this.music = new Audio(SOUNDS.music);
      this.music.loop = true;
      this.music.preload = 'auto';
      this.music.volume = 0;
      this.music.addEventListener('error', () => {
        this.musicFailed = true;
        log('music failed: ' + SOUNDS.music);
      });
    }
    if (!this.music.paused) { this.fadeTo(MUSIC_VOLUME); return; }
    this.music.volume = 0;
    this.music.play().then(() => this.fadeTo(MUSIC_VOLUME)).catch(() => { /* ينتظر أول تفاعل */ });
  }
  /** يقلب إعداد الموسيقى ويحفظه ويرجع الحالة الجديدة */
  toggleMusic() {
    db.settings.music = !db.settings.music;
    save();
    this.syncMusic();
    return db.settings.music;
  }
  vibrate(ms = 15) { if (db.settings.vibration) navigator.vibrate?.(ms); }
}
export const sound = new SoundManager();
