// مؤثرات محلية مع بديل WebAudio، وبحد ثمانية أصوات متزامنة.
import { SOUNDS } from '../config/sounds.js';
import { db, log } from './store.js';

const TONES = { click: [660, .05], swap: [420, .07], match: [880, .1], create: [1040, .18], rocket: [300, .25], blast: [110, .35], zap: [1200, .3], lightBurst: [1700, .25], crack: [1500, .08], win: [784, .6], lose: [196, .6] };

class SoundManager {
  cache = new Map();
  last = {};
  ctx = null;
  music = null;
  active = new Set();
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
  preload() { Object.keys(SOUNDS).filter((n) => n !== 'music').forEach((n) => this.load(n)); }
  play(name, { pitch = 1 } = {}) {
    if (!db.settings.sfx) return;
    const now = performance.now();
    if (now - (this.last[name] || 0) < 60) return;
    this.last[name] = now;
    const e = this.load(name);
    if (e && !e.failed && e.audio.readyState >= 2) {
      const a = e.audio.cloneNode();
      if (this.active.size >= 8) {
        const oldest = this.active.values().next().value;
        oldest.pause(); this.active.delete(oldest);
      }
      a.volume = 0.6;
      a.playbackRate = Math.max(.7, Math.min(1.35, pitch));
      this.active.add(a);
      const release = () => this.active.delete(a);
      a.addEventListener('ended', release, { once: true });
      a.addEventListener('error', release, { once: true });
      a.play().catch(() => { release(); this.synth(name); });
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
  syncMusic() {
    if (!document.hidden && this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
    if (document.hidden) { this.active.forEach((audio) => audio.pause()); this.active.clear(); }
    if (document.hidden || !db.settings.music || !SOUNDS.music) { this.music?.pause(); return; }
    if (!this.music) { this.music = new Audio(SOUNDS.music); this.music.loop = true; this.music.volume = .3; }
    this.music.play().catch(() => {});
  }
  vibrate(ms = 15) { if (db.settings.vibration) navigator.vibrate?.(ms); }
}
export const sound = new SoundManager();
