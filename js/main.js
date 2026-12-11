import { db, me, activeBan } from './ui/store.js';
import { sound } from './ui/sound.js';
import { el, A } from './ui/dom.js';
import { t } from './ui/i18n.js';
import { applyPrefs } from './ui/prefs.js';
import { go } from './ui/screens.js';
import { syncEvents } from './ui/events.js';
import { start as startOnline } from './ui/online.js';
import { mountWeather } from './ui/weather.js';
import { initBackendUi } from './ui/account.js';

document.documentElement.dir = db.settings.lang === 'en' ? 'ltr' : 'rtl';
applyPrefs();
const stage = document.getElementById('stage');
const bar = document.getElementById('progress');

const assets = [
  ...['lion', 'diamond', 'pearl', 'crown', 'ice1', 'ice2', 'rocket', 'lightball', 'hexagon'].map((x) => `match3_gems/${x}`),
  ...['hammer', 'arrow', 'cannon', 'shuffle', 'tnt', 'propeller'].map((x) => `boosters/${x}`),
  ...['shop', 'home', 'leaders', 'clans'].map((x) => `nav_icons/${x}`),
  'full_screens/lobby_castle', 'hud_elements/tile',
];
let loaded = 0;
const one = (path) => new Promise((done) => {
  const i = new Image();
  i.onload = i.onerror = () => { bar.style.width = `${(++loaded / assets.length) * 100}%`; done(); };
  i.src = A(path);
});
sound.preload();
// لا ننتظر الشبكة أكثر من 6 ثوانٍ
await Promise.race([Promise.all(assets.map(one)), new Promise((r) => setTimeout(r, 6000))]);

const ban = activeBan();
if (ban) stage.replaceChildren(el('section', { class: 'screen loading' }, el('h1', { class: 'brand' }, 'Arab-Kingdom'), el('p', {}, `${t('banned')}: ${ban.reason || ''}`), el('p', { dir: 'ltr' }, me().id)));
else { go('home'); mountWeather(); }
syncEvents();
startOnline();
initBackendUi();
addEventListener('pointerdown', () => sound.syncMusic(), { once: true });
