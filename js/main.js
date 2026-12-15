import {mountAuthCallback} from './ui/auth-callback.js';
import {mountOutbox} from './cloud/outbox.js';
import { mountViewport } from './ui/viewport.js';
import { db, me, activeBan } from './ui/store.js';
import { sound } from './ui/sound.js';
import { el, A } from './ui/dom.js';
import { t } from './ui/i18n.js';
import { applyPrefs } from './ui/prefs.js';
import { go } from './ui/screens.js';
import { mountWeather } from './ui/weather.js';
import { initBackendUi } from './ui/account.js';

mountViewport();
document.documentElement.lang=db.settings.lang;
document.documentElement.dir = db.settings.lang === 'en' ? 'ltr' : 'rtl';
applyPrefs();
const stage = document.getElementById('stage');
const bar = document.getElementById('progress');

const assets = [
  ...['lion', 'diamond', 'pearl', 'crown', 'ice1', 'ice2', 'rocket', 'lightball', 'hexagon'].map((x) => `match3_gems/${x}`),
  ...['hammer', 'arrow', 'cannon', 'shuffle', 'tnt', 'propeller'].map((x) => `boosters/${x}`),
  ...['shop', 'home', 'leaders', 'clans'].map((x) => `nav_icons/${x}`),
  'full_screens/lobby_castle', 'hud_elements/tile', 'hud_elements/bar_gem',
];
let loaded = 0;
const one = (path) => new Promise((done) => {
  const i = new Image();
  i.onload = i.onerror = () => { bar.style.width = `${(++loaded / assets.length) * 100}%`; done(); };
  i.src = A(path);
});
sound.preload();
await Promise.race([Promise.all(assets.map(one)), new Promise((r) => setTimeout(r, 6000))]);

const renderBanned = (ban) => stage.replaceChildren(
  el('section', { class: 'screen loading' },
    el('h1', { class: 'brand' }, 'Arab-Kingdom'),
    el('p', {}, `${t('banned')}: ${ban.reason || ''}`),
    el('p', { dir: 'ltr' }, me().uid || me().id)),
);

const refreshLobbyIfVisible = () => {
  const b = activeBan();
  if (b) {
    renderBanned(b);
    return;
  }
  if (document.querySelector('.screen.lobby') && !document.querySelector('.dialog') && !document.querySelector('.community-panel')) {
    go();
  }
};

const ban = activeBan();
if (ban) renderBanned(ban);
else { go('home');  }

mountOutbox();
mountAuthCallback();
document.addEventListener('supabase:recovery',async()=>{const {openAccount}=await import('./ui/account.js');openAccount();});
initBackendUi();
document.addEventListener('supabase:profile', refreshLobbyIfVisible);
document.addEventListener('supabase:auth', refreshLobbyIfVisible);
addEventListener('pointerdown', () => sound.syncMusic(), { once: true });

// Explicit opt-in preview; normal launch and saved progression are unchanged.
if(new URLSearchParams(location.search).get('preview')==='effects'){
  const {openEffectsPreview}=await import('./ui/effects-preview.js');openEffectsPreview();
}
