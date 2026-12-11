// تفضيلات العرض والأداء: الجودة، الأنميشن، FPS، الألوان، الأوضاع، توفير الطاقة.
import { db, save } from './store.js';
import { sound } from './sound.js';

const root = document.documentElement;
const LOW = { quality: 'low', anim: 'reduced' };

export function prefs() { return db.settings; }
export function isLowPower() { return !!(db.settings.power || db.settings.quality === 'low' || db.settings.anim === 'off'); }
export function animOn() { return db.settings.anim !== 'off' && !db.settings.power; }
export function maxParticles() {
  if (db.settings.power) return 2;
  return { low: 3, medium: 5, high: 7 }[db.settings.quality] || 5;
}
export function frameBudget() { return db.settings.power ? 33 : db.settings.fps === 30 ? 33 : 16; }

/** يطبّق التفضيلات على الصفحة (كلاس على <html> + متغيرات CSS) */
export function applyPrefs() {
  const s = db.settings;
  root.dataset.quality = s.quality;
  root.dataset.anim = s.anim;
  root.dataset.contrast = s.contrast ? 'high' : 'normal';
  root.dataset.theme = s.theme;
  root.dataset.power = s.power ? 'on' : 'off';
  root.style.setProperty('--fx-fps', String(s.power ? 30 : s.fps));
  root.style.setProperty('--fx-dur', s.anim === 'reduced' ? '.6' : '1');
}

/** تبديل مفرد مع حفظ وإعادة تطبيق */
export function setPref(key, value) {
  db.settings[key] = value;
  if (key === 'power' && value) { db.settings.quality = LOW.quality; db.settings.anim = LOW.anim; db.settings.fps = 30; }
  save();
  applyPrefs();
  sound.syncMusic();
  document.dispatchEvent(new CustomEvent('prefs:update'));
  return value;
}

/** وصف سريع للوضع الحالي (يظهر في الإعدادات) */
export const PREFS = {
  quality: { key: 'quality', label: 'quality', options: [['low', 'low'], ['medium', 'medium'], ['high', 'high']] },
  anim: { key: 'anim', label: 'animations', options: [['off', 'off'], ['reduced', 'reduced'], ['full', 'full']] },
  fps: { key: 'fps', label: 'fps', options: [[30, '30'], [60, '60']] },
  theme: { key: 'theme', label: 'theme', options: [['ice', 'themeIce'], ['royal', 'themeRoyal'], ['night', 'themeNight']] },
};
