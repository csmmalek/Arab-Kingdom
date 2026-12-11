import { mountViewport } from './ui/viewport.js';
import { warmHeroAssets } from './ui/hero-canvas.js';
import { db, me, activeBan } from './ui/store.js';
import { sound } from './ui/sound.js';
import { el, A } from './ui/dom.js';
import { t } from './ui/i18n.js';
import { go } from './ui/screens.js';
import { OBSTACLE_ASSETS } from './ui/obstacle-art.js';
import { BURST_ASSETS } from './ui/booster-fx.js';

mountViewport();

document.documentElement.lang = db.settings.lang;
document.documentElement.dir = db.settings.lang === 'en' ? 'ltr' : 'rtl';
const stage = document.getElementById('stage');
const bar = document.getElementById('progress');

const assets = [
  ...['lion', 'diamond', 'pearl', 'crown', 'ice1', 'ice2', 'rocket', 'hexagon'].map((x) => `match3_gems/${x}`),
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
[...BURST_ASSETS, ...OBSTACLE_ASSETS, 'assets/specials/light.svg', 'assets/boosters/tnt.svg'].forEach((src) => { const image = new Image(); image.src = src; });
warmHeroAssets();
sound.preload();
// لا ننتظر الشبكة أكثر من 6 ثوانٍ
await Promise.race([Promise.all(assets.map(one)), new Promise((r) => setTimeout(r, 6000))]);

const ban = activeBan();
if (ban) stage.replaceChildren(el('section', { class: 'screen loading' }, el('h1', { class: 'brand' }, 'Arab-Kingdom'), el('p', {}, `${t('banned')}: ${ban.reason || ''}`), el('p', { dir: 'ltr' }, me().id)));
else go('home');
// أعد المحاولة عند التفاعل إذا منع WebView التشغيل التلقائي.
addEventListener('pointerdown', () => sound.syncMusic());
document.addEventListener('visibilitychange', () => sound.syncMusic());
