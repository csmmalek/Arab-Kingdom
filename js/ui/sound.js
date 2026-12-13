// مدير الصوت: ملفات خارجية مرخّصة فقط (AudioBuffer + HTMLAudioElement) بدون أي توليد اصطناعي (No Oscillator)
import { SOUNDS } from '../config/sounds.js';
import { db, save, log } from './store.js';

const SFX_NAMES = ['click', 'swap', 'match', 'create', 'rocket', 'blast', 'crack', 'shatter', 'win', 'lose'];
const MUSIC_VOLUME = 0.35;
const FADE_MS = 900;

class SoundManager {
  cache = new Map();
  buffers = new Map();
  rawBytes = new Map();
  pendingDecode = new Set();
  last = {};
  ctx = null;
  music = null;
  musicFailed = false;
  fadeTimer = 0;

  constructor() {
    if (typeof addEventListener !== 'function') return;
    const unlock = () => {
      this.ensureCtx();
      if (this.wanted() && this.music?.paused) this.syncMusic();
    };
    for (const ev of ['pointerdown', 'keydown', 'touchstart']) {
      addEventListener(ev, unlock, { passive: true });
    }
  }

  ensureCtx() {
    const AC = typeof AudioContext !== 'undefined' ? AudioContext : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null);
    if (!AC) return null;
    if (!this.ctx) {
      try { this.ctx = new AC(); } catch { return null; }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.rawBytes.size && this.ctx.state === 'running') {
      for (const [url, buf] of this.rawBytes) {
        if (!this.buffers.has(url) && !this.pendingDecode.has(url)) {
          this._decode(url, buf);
        }
      }
    }
    return this.ctx;
  }

  _decode(url, arrayBuf) {
    if (!this.ctx || !arrayBuf || this.buffers.has(url) || this.pendingDecode.has(url)) return;
    this.pendingDecode.add(url);
    this.ctx.decodeAudioData(arrayBuf.slice(0))
      .then((decoded) => {
        this.buffers.set(url, decoded);
      })
      .catch(() => { /* تبقى نسخة HTMLAudioElement الخارجية جاهزة */ })
      .finally(() => {
        this.pendingDecode.delete(url);
      });
  }

  wanted() { return !!db.settings.music && !!SOUNDS.music && !this.musicFailed; }

  load(name) {
    const url = SOUNDS[name];
    if (!url || typeof Audio === 'undefined') return null;
    let e = this.cache.get(url);
    if (!e) {
      e = { audio: new Audio(), failed: false };
      e.audio.preload = 'auto';
      e.audio.crossOrigin = 'anonymous';
      e.audio.addEventListener('error', () => { e.failed = true; log(`sound failed: ${name}`); });
      e.audio.src = url;
      this.cache.set(url, e);

      if (typeof fetch === 'function') {
        fetch(url, { mode: 'cors' })
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .then((buf) => {
            if (!buf) return;
            this.rawBytes.set(url, buf);
            if (this.ctx && this.ctx.state === 'running') this._decode(url, buf);
          })
          .catch(() => { /* يستخدم العنصر الصوتي الخارجي مباشرة */ });
      }
    }
    return e;
  }

  preload() {
    SFX_NAMES.forEach((n) => this.load(n));
  }

  play(name, { pitch = 1, volume = 0.62 } = {}) {
    if (!db.settings.sfx) return false;
    const url = SOUNDS[name];
    if (!url) return false;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minGap = name === 'match' || name === 'crack' || name === 'shatter' ? 28 : 50;
    if (now - (this.last[name] || 0) < minGap) return false;
    this.last[name] = now;

    const e = this.load(name);
    const rate = Math.max(0.7, Math.min(1.65, Number(pitch) || 1));
    const vol = Math.max(0.05, Math.min(1, Number(volume) || 0.62));

    // 1) تشغيل فوري عبر WebAudio AudioBuffer للملف الخارجي المفكوك (يدعم تغيير النغمة أثناء الشلال بدون أي توليد)
    const ctx = this.ensureCtx();
    const buffer = this.buffers.get(url);
    if (ctx && buffer && ctx.state === 'running') {
      try {
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buffer;
        src.playbackRate.value = rate;
        gain.gain.value = vol;
        src.connect(gain).connect(ctx.destination);
        src.start(0);
        return true;
      } catch { /* ننتقل للنسخة الصوتية الخارجية التالية */ }
    }

    // 2) تشغيل مباشر عبر HTMLAudioElement لنفس الملف الخارجي المرخّص (بلا أي بديل مولّد)
    if (e && !e.failed) {
      try {
        const a = e.audio.readyState >= 2 ? e.audio.cloneNode() : (e.audio.paused ? e.audio : new Audio(url));
        a.volume = vol;
        if ('preservesPitch' in a) a.preservesPitch = false;
        a.playbackRate = rate;
        a.play().catch(() => {});
        return true;
      } catch { return false; }
    }
    return false;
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
    if (typeof Audio === 'undefined') return;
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

  vibrate(ms = 15) { if (db.settings.vibration && typeof navigator !== 'undefined') navigator.vibrate?.(ms); }
}

export const sound = new SoundManager();
