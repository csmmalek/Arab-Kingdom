import {inboxBadge,openInbox} from './inbox.js';
import {trialForId} from '../core/kingdom-trials.js';
import {openKingdomTrials} from './kingdom-trials.js';
import {roundBrief} from './round-brief.js';
import {homeRegionProgress} from './home-region-progress.js';
import {powerLightEntry} from './power-light.js';
import {dailyJourney,journeySummary} from '../core/journal.js';
import {loadLocalRound} from './local-round.js';
import {openSupabaseShop} from './supabase-shop.js';
import {beginRound} from '../cloud/rounds.js';
import {communityBody} from './community.js';
import {openCollection,openCloudSeason} from './collection.js';
import {openCloudBackup} from './cloud-backup.js';
import {localLivesText,localLives} from './local-lives.js';
import {GAMEPLAY_MUSIC} from '../config/gameplay-music.js';
import {openLocalShop} from './local-shop.js';
import {claimLocalDaily} from '../core/local-rewards.js';
import {loadJournal,journeyOwner,updateLocalWallet} from './journal.js';
import {openExpedition} from './expedition.js';
import {openSyncStatus} from './sync-status.js';
import {openDailyJourney} from './daily-journey.js';
import {openSupabaseAccount} from './supabase-account.js';
import {featureEntry} from './feature-entry.js';
import {bossForId} from '../core/bosses.js';
import {openKingdoms} from './kingdoms.js';
import {openGarden,loadLocalGarden} from './garden.js';
import {requestClanJoin,reviewClanJoin,getClanJoinRequests} from '../cloud/clans.js';
import {openClanSettings,CLAN_BADGES} from './clan-settings.js';
import {transferClanLeadership} from '../cloud/clans.js';
import { scenery } from './scenery.js';
import { CONFIG } from '../config/game.js';
import { db, save, me, refreshLives, applyServerProfile } from './store.js';
import { sound } from './sound.js';
import { el, img, btn, modal, toast, closeAll } from './dom.js';
import { t } from './i18n.js';
import { startLevel, goalArt } from './game-view.js';
import { generateLevel } from '../core/levels.js';
import { chatBody } from './chat.js';
import { openCoop } from './coop.js';
import { FRAMES } from '../config/frames.js';
import { PACKS, usd } from '../core/pricing.js';
import { setPref } from './prefs.js';
import { avatar } from './avatar.js';
import { openWheel } from './wheel.js';
import { eventBadges, openEventHub } from './events.js';
import { openAccount, cloudStatus, isCloudAdmin, cloudState } from './account.js';
import { getCloudState,community,refreshProfile } from '../cloud/client.js';
import {
  buyCoinPack,
  buyBooster,
  buyFrame,
  openChestServer,
  consumeInGameItem,
  createGemOrder,
  listMyGemOrders,
  fetchSupportWhatsApp,
} from '../cloud/economy.js';
import {
  sendFriendRequest,
  respondFriendRequest,
  removeFriend,
  blockUser,
  unblockUser,
  listFriends,
  listBlockedUsers,
  listIncomingRequests,
  listOutgoingRequests,
  listDiscoverablePlayers,
} from '../cloud/social.js';
import {
  createClan,
  joinClan,
  leaveClan,
  setClanMemberRole,
  kickClanMember,
  requestClanHelp,
  sendClanHelp,
  listClans,
  getClanDetails,
  getClanMembers,
  getClanHelpRequests,
} from '../cloud/clans.js';
import { submitReport } from '../cloud/moderation.js';
import { syncProfileNow, updateCosmeticProfile, fetchLeaderboard } from '../cloud/profile.js';
import { normalizePhone, buildWhatsAppUrl } from '../cloud/validators.js';
import { cloudError } from '../cloud/errors.js';

const stage = () => document.getElementById('stage');
let tab = 'home';

const cloudLang = () => (db.settings.lang === 'en' ? 'en' : 'ar');
const isCloudSignedIn = () => {
  const f = getCloudState();
  return !!(f.configured && f.user);
};
function requireCloudSignIn() {
  if (!isCloudSignedIn()) {
    toast(t('cloudNeedSignIn'));
    openAccount();
    return false;
  }
  return true;
}

const num = (n) => Number(n || 0).toLocaleString('en-US');
function resource(art, value, id, onPlus) {
  return el('button', { class: `res ${art}`, type: 'button', onclick: () => { sound.play('click'); onPlus?.(); } },
    img(`hud_elements/${art}`, 'bg'), el('span', { id }, value));
}
function musicBtn() {
  const on = db.settings.music;
  return el('button', {
    class: `icon musicbtn ${on ? 'on' : 'off'}`, type: 'button', 'aria-label': t('music'),
    'aria-pressed': String(on), title: t('music'),
    onclick: () => { sound.play('click'); sound.toggleMusic(); refreshMusicBtn(); },
  });
}
function refreshMusicBtn() {
  const on = db.settings.music;
  document.querySelectorAll('.musicbtn').forEach((b) => {
    b.classList.toggle('on', on); b.classList.toggle('off', !on);
    b.setAttribute('aria-pressed', String(on));
  });
}
function topbar() {
  const p = me();
  const signed = isCloudSignedIn();
  const timer = signed ? refreshLives(p) : null;
  const localWallet=loadJournal().wallet;
  const livesText = signed ? (p.lives>=CONFIG.maxLives?`${p.lives} MAX`:timer?`${p.lives} · ${timer}`:String(p.lives)) : `${p.lives>=CONFIG.maxLives?CONFIG.maxLives:p.lives}${p.lives>=CONFIG.maxLives?' MAX':''}`;
  const profile=btn([avatar(p,'home-profile-avatar'),el('span',{class:'home-profile-copy'},el('strong',{},p.name||'Player'),el('small',{},`★ ${num(signed?p.stars:journeySummary(loadJournal()).bestStars)} · ${signed?(db.settings.lang==='en'?'Cloud':'سحابي'):(db.settings.lang==='en'?'Local':'محلي')}`)),signed?inboxBadge():null],()=>openSupabaseAccount(),'home-profile',{'aria-label':db.settings.lang==='en'?'Player profile':'ملف اللاعب'});
  return el('header', { class: `topbar${tab==='home'?' home-topbar':''}`, dir: 'ltr' },tab==='home'?profile:null,
    resource('bar_heart', tab==='home'&&!signed?localLivesText():livesText, 'lives', () => go('shop')),
    resource('bar_coin', num(tab==='home'&&!signed?localWallet.coins:p.coins), 'coins', () => {if(tab==='home')return signed?openSupabaseShop(p.uid):openLocalShop(()=>go('shop'));shopTab = 'coins'; go('shop'); }),
    resource('bar_gem', num(tab==='home'&&!signed?localWallet.gems:p.gems), 'gems', () => {if(tab==='home')return signed?openSupabaseShop(p.uid):openLocalShop(()=>go('shop'));shopTab = 'gems'; go('shop'); }),
    musicBtn(),
    btn('', openSettings, 'icon settingsbtn', { 'aria-label': t('settings') }));
}
// Profile updates patch resource text only: preserve open dialogs, chat and input.
export function updateLobbyResources(){
 const bar=document.querySelector('.screen.lobby .topbar');if(!bar||!isCloudSignedIn())return;
 const p=me(),timer=refreshLives(p),values={coins:num(p.coins),gems:num(p.gems),lives:p.lives>=CONFIG.maxLives?`${p.lives} MAX`:timer?`${p.lives} · ${timer}`:String(p.lives)};
 for(const [id,value] of Object.entries(values)){const node=bar.querySelector(`#${id}`);if(node&&node.textContent!==value)node.textContent=value;}
 const name=bar.querySelector('.home-profile-copy strong');if(name)name.textContent=p.name||'Player';
 const stars=bar.querySelector('.home-profile-copy small');if(stars)stars.textContent=`★ ${num(p.stars)} · ${db.settings.lang==='en'?'Cloud':'سحابي'}`;
}
function navIcon(k) { return k === 'chat' ? 'nav_icons/chat.svg' : `nav_icons/${k}`; }
function navbar() {
  const items = [['shop', CONFIG.flags.shop], ['chat', true], ['home', true], ['leaders', CONFIG.flags.leaderboard], ['clans', CONFIG.flags.clans]];
  return el('nav', { class: 'navbar' }, items.filter(([, on]) => on).map(([k]) =>
    el('button', { class: `nav ${tab === k ? 'selected' : ''}`, type: 'button', 'data-tab': k, onclick: () => { sound.play('click');if(k==='shop')return isCloudSignedIn()?openSupabaseShop(me().uid):openLocalShop(()=>go('shop')); go(k); } }, img(navIcon(k), '', t(k)), el('span', {}, t(k)))));
}
export function go(name = tab) {
  tab = name;
  closeAll();
  const body = { home, shop, chat, leaders:()=>[communityBody('leaders')], clans:()=>[communityBody('clans')] }[tab]();
  stage().replaceChildren(el('section', { class: `screen lobby ${tab}` }, scenery(tab === 'home'), topbar(), el('main', {}, body), navbar()));
}
function chat() { return [chatBody(() => go('chat'))]; }
setInterval(() => {
  const n = document.getElementById('lives');
  if (n) {
    const signed = isCloudSignedIn();
    const p = me();
    const timer = signed ? refreshLives(p) : null;
    n.textContent = tab==='home'&&!signed?localLivesText():p.lives>=CONFIG.maxLives?`${p.lives} MAX`:timer?`${p.lives} · ${timer}`:String(p.lives);
  }
}, 1000);

const HELPERS = [
  { key: 'rocket', piece: 'rocketH', art: 'match3_gems/rocket' },
  { key: 'propeller', piece: 'propeller', art: 'boosters/propeller' },
  { key: 'light', piece: 'light', art: 'match3_gems/lightball' },
];
const helperName = { rocket: 'rocketPiece', propeller: 'propeller', light: 'lightball' };

function preGame(n) {
  if (!requireCloudSignIn()) return;
  const p = me();
  const level = generateLevel(n, db.overrides.levels?.[n],2);
  const picked = new Set();
  let startBtn = null;
  let starting = false;

  const start = async () => {
    if (starting) return;
    if (!requireCloudSignIn()) return;
    const pieces = [];
    if (picked.size > 0) {
      starting = true;
      if (startBtn) startBtn.disabled = true;
      try {
        for (const h of HELPERS) {
          if (picked.has(h.key) && (p.helpers?.[h.key] || 0) > 0) {
            const res = await consumeInGameItem('helper', h.key);
            if (res?.profile) applyServerProfile(res.profile);
            pieces.push(h.piece);
          }
        }
      } catch (err) {
        starting = false;
        if (startBtn) startBtn.disabled = false;
        toast(cloudError(err, cloudLang()));
        return;
      }
    }
    play(n, { skipPrep: true, startPieces: pieces });
  };

  const cards = HELPERS.map((h) => {
    const have = p.helpers?.[h.key] || 0;
    const card = el('button', { class: `helper ${have ? '' : 'empty'}`, type: 'button', 'aria-label': t(helperName[h.key]),
      onclick: () => {
        if (!have) return toast(t('noHelpers'));
        if (picked.has(h.key)) picked.delete(h.key); else picked.add(h.key);
        card.classList.toggle('picked', picked.has(h.key));
        sound.play('click');
      } },
      img(h.art, 'helper-art', t(helperName[h.key])), el('b', {}, t(helperName[h.key])), el('i', {}, String(have)));
    return card;
  });
  startBtn = btn(t('start'), start, 'gold');
  modal(t('prepare'), [
    el('div', { class: 'prep-level' }, `${t('level')} ${n}`),
    el('div', { class: 'prep-goals' }, level.goals.map((g) => el('div', { class: 'prep-goal' }, img(goalArt(g.type), 'goal-ico'), el('b', {}, String(g.count))))),
    el('h3', { class: 'section-title' }, `🧩 ${t('helpers')}`),
    el('div', { class: 'helpers-row' }, cards),
    el('small', { class: 'note' }, t('helperNote')),
    startBtn,
    btn(`🤝 ${t('coop')}`, () => { closeAll(); openCoop(n); }, 'blue'),
    btn(t('cancel'), () => closeAll(), 'blue small'),
  ]);
}

export function play(n, opts = {}) {
  if(!opts.test)return playGardenLocal(n);
  const p = me();
  if (!opts.test) {
    refreshLives(p);
    if (!opts.free && p.lives <= 0) { toast(t('noLives')); return go('shop'); }
    if (!opts.skipPrep) return preGame(n);
  }
  closeAll();
  stage().replaceChildren(startLevel(n, { ...opts, onExit: (next) => (next ? play(next, opts) : go('home')) }));
}

let launchingJourney=false;
async function playGardenLocal(level,{offline=false,prepared=false}={}){
 if(launchingJourney)return;
 const progress=loadLocalGarden();
 const next=Array.from({length:500},(_,i)=>i+1).find(n=>!progress.wonLevels.includes(n))||500;
 const n=level||(!offline&&isCloudSignedIn()&&navigator.onLine!==false?me().level:next);
 const cloud=!offline&&isCloudSignedIn()&&navigator.onLine!==false&&n<=me().level&&!db.overrides.levels?.[n];
 if(!prepared&&!loadLocalRound(journeyOwner(),n)){roundBrief(generateLevel(n,db.overrides.levels?.[n],2),{cloud,onStart:()=>playGardenLocal(n,{offline,prepared:true})});return;}
 let onlineSession=null;
 if(!offline&&isCloudSignedIn()&&navigator.onLine!==false&&n<=me().level&&!db.overrides.levels?.[n]){
  launchingJourney=true;try{onlineSession=await beginRound(n);}catch(error){modal(db.settings.lang==='en'?'Cloud round unavailable':'تعذرت الجولة السحابية',[el('p',{},db.settings.lang==='en'?'No cloud reward is promised without a verified round. Retry the same level or play a local round.':'لن تُمنح مكافأة سحابية دون توثيق. أعد محاولة نفس المرحلة أو العب محليًا.'),btn(db.settings.lang==='en'?'Retry pending round':'إعادة محاولة الجولة المعلقة',()=>{closeAll();playGardenLocal(error.pendingLevel||n);},'gold'),btn(db.settings.lang==='en'?'Play locally':'لعب محلي',()=>{closeAll();playGardenLocal(n,{offline:true});},'blue')]);return;}finally{launchingJourney=false;}
 }
 if(!onlineSession&&!loadLocalRound(journeyOwner(),n)&&localLives().count<=0){toast(db.settings.lang==='en'?'No hearts. A heart regenerates every 25 minutes.':'نفدت القلوب؛ يتجدد قلب كل 25 دقيقة.');return;}
 closeAll();stage().replaceChildren(startLevel(n,{test:true,gardenPractice:true,onlineSession,onExit:target=>target?playGardenLocal(target,{offline}):go('home')}));
}

function playTrial(id){
 const trial=trialForId(id);if(!trial)return;
 closeAll();stage().replaceChildren(startLevel(1,{test:true,free:true,trialId:id,onExit:target=>target?playTrial(id):(go('home'),openKingdomTrials(playTrial))}));
}

function playGuardian(id){
 const boss=bossForId(id);if(!boss)return;
 if(localLives().count<=0){toast(db.settings.lang==='en'?'No hearts':'نفدت القلوب');return;}
 closeAll();stage().replaceChildren(startLevel(boss.level,{test:true,gardenPractice:true,bossId:id,onExit:target=>target?playGuardian(id):go('home')}));
}

function home() {
  const p = {...me(),level:isCloudSignedIn()&&navigator.onLine!==false?me().level:Array.from({length:500},(_,i)=>i+1).find(n=>!loadLocalGarden().wonLevels.includes(n))||500};
  const fb = getCloudState();
  const signed = isCloudSignedIn();
  const todayUtc = new Date().toISOString().slice(0, 10);
  const journal=loadJournal(),daily=dailyJourney(journal),summary=journeySummary(journal);
  const claimedToday = journal.wallet.lastGiftDay === todayUtc;

  return [
    el('h1', { class: 'brand' }, CONFIG.name),
    homeRegionProgress(()=>playGardenLocal()),
    el('div',{class:'home-shortcuts home-rail-left','aria-label':db.settings.lang==='en'?'Kingdom activities':'أنشطة المملكة'},
      featureEntry({label:db.settings.lang==='en'?'Kingdoms':'الممالك',art:'nav_icons/home',onOpen:()=>openKingdoms(playGardenLocal,playGuardian,playTrial),className:'atlas-entry'}),
      featureEntry({label:db.settings.lang==='en'?'Garden':'الحديقة',art:'ui_icons/garden-tree.svg',onOpen:()=>openGarden(()=>playGardenLocal()),className:'garden-entry'}),
      featureEntry({label:db.settings.lang==='en'?'Companions':'المرافقون',art:'hud_elements/avatar1',onOpen:()=>openExpedition('companions'),className:'companions-entry'}),
      featureEntry({label:db.settings.lang==='en'?'Relics':'التحف',art:'ui_icons/crown_s',onOpen:()=>openExpedition('relics'),className:'relics-entry'})),
    el('div',{class:'home-shortcuts home-rail-right','aria-label':db.settings.lang==='en'?'Events and goals':'الأحداث والأهداف'},
      featureEntry({label:db.settings.lang==='en'?'Events':'الأحداث',art:'ui_icons/gift',onOpen:()=>openEventHub(),className:'events-entry'}),
      featureEntry({label:t('wheel'),art:'ui_icons/royal-wheel.svg',onOpen:()=>openWheel(),className:'wheel-entry'}),
      featureEntry({label:db.settings.lang==='en'?'Cards':'البطاقات',art:'ui_icons/collection-book.svg',onOpen:openCollection,className:'cards-entry'}),
      featureEntry({label:db.settings.lang==='en'?'Season pass':'السيزون باس',art:'ui_icons/season-banner.svg',onOpen:openCloudSeason,className:'season-entry'}),
      featureEntry({label:db.settings.lang==='en'?'Tasks':'المهام',art:'ui_icons/trophy',onOpen:openDailyJourney,className:'tasks-entry',badge:`${daily.tasks.filter(t=>t.done).length}/3`})),
    powerLightEntry(signed&&navigator.onLine!==false?fb.profile?.winStreak||0:summary.currentStreak),
    el('div', { class: db.finishedAll ? 'level-banner done' : 'level-banner' }, db.finishedAll ? t('comingSoon') : `${t('level')} ${p.level}`),
    el('div', { class: 'play-row' },
      btn(img('ui_icons/gift', '', t('gift')), () => {
        if(signed){const status=el('p',{class:'note',role:'status'});modal(t('gift'),[el('p',{},db.settings.lang==='en'?'Daily cloud chest · 100 coins, once per UTC day.':'صندوق سحابي يومي · 100 عملة مرة واحدة لكل يوم UTC.'),btn(t('claim'),async e=>{e.currentTarget.disabled=true;try{const r=await community('daily');await refreshProfile().catch(()=>{});status.textContent=r.duplicate?t('claimed'):'+100 🪙';}catch(error){status.textContent=cloudError(error,db.settings.lang);e.currentTarget.disabled=false;}},'gold'),status]);return;}
        const owner=journeyOwner();
        const claimBtn=btn(`${t('claim')} 🪙 100`,()=>{
          if(!updateLocalWallet(owner,w=>claimLocalDaily(w)))return toast(db.settings.lang==='en'?'Already claimed or save failed':'تم الجمع سابقًا أو تعذر الحفظ');
          sound.play('reward');toast(db.settings.lang==='en'?'+100 local coins saved':'+100 عملة محلية محفوظة');go('home');
        },'gold');
        modal(t('gift'), [
          img('ui_icons/gift', 'hero'),
          el('p',{class:'note'},db.settings.lang==='en'?'Device-local daily gift. No sign-in required; not a cloud or paid balance. Device-clock dependent.':'هدية يومية محلية دون تسجيل، وليست رصيدًا سحابيًا أو مدفوعًا. تعتمد على ساعة الجهاز.'),
          claimedToday ? el('p', {}, t('claimed')) : claimBtn,
          btn(db.settings.lang==='en'?'Synchronization status':'حالة المزامنة',openSyncStatus,'blue small'),
        ]);
      }, 'round', { 'aria-label': t('gift') }),
      btn([el('b', {}, `${t('level')} ${p.level}`),el('small',{},t('start'))], () => play(p.level), 'big play'),
      btn(img('ui_icons/trophy', '', t('quests')), openDailyJourney, 'round', { 'aria-label': t('quests') })),
  ];
}

let shopTab = 'boosters';
let lastPhone = '';
let cachedSupportWa = '';
let shopBusy = false;

async function orderPack(pack, phoneInput, triggerBtn) {
  if (!requireCloudSignIn()) return;
  const p = me();
  const cleanPhone = normalizePhone(phoneInput?.value || lastPhone);
  if (!cleanPhone) {
    toast(t('badPhone'));
    phoneInput?.focus();
    return;
  }
  if (shopBusy) return;
  shopBusy = true;
  if (triggerBtn) triggerBtn.disabled = true;
  try {
    const res = await createGemOrder({ packId: pack.id, phone: cleanPhone });
    if (!cachedSupportWa) {
      cachedSupportWa = await fetchSupportWhatsApp();
    }
    const waUrl = buildWhatsAppUrl(cachedSupportWa, {
      orderId: res.orderId,
      packId: pack.id,
      gems: pack.gems,
      usd: pack.usd,
      phone: cleanPhone,
      playerName: p.name,
    });
    sound.play('win');
    modal(t('priceList'), [
      img('rewards/gems.svg', 'hero'),
      el('p', {}, `${num(pack.gems)} ${t('gems')} · ${usd(pack.usd)}`),
      el('p', { class: 'order-id', dir: 'ltr' }, `#${res.orderId}`),
      el('b', { class: 'ok' }, t('orderCreated')),
      el('a', { class: 'btn gold', href: waUrl, target: '_blank', rel: 'noopener noreferrer' }, t('openWhatsapp')),
      el('small', { class: 'note' }, t('whatsappNote')),
      btn(t('ok'), () => { closeAll(); go('shop'); }, 'blue small'),
    ]);
  } catch (err) {
    toast(cloudError(err, cloudLang()));
  } finally {
    shopBusy = false;
    if (triggerBtn) triggerBtn.disabled = false;
  }
}

function gemShop() {
  const signed = isCloudSignedIn();
  const phoneInput = el('input', {
    class: 'field',
    type: 'tel',
    dir: 'ltr',
    placeholder: t('phonePh'),
    'aria-label': t('phone'),
    value: lastPhone,
    oninput: (e) => { lastPhone = e.target.value; },
  });

  const ordersBox = el('div', { class: 'cloud-board' });
  if (signed) {
    ordersBox.append(el('h3', {}, `🧾 ${t('myOrders')}`), el('p', { class: 'note dim' }, t('loading')));
    listMyGemOrders(10).then((rows) => {
      ordersBox.replaceChildren(el('h3', {}, `🧾 ${t('myOrders')}`));
      if (!rows.length) {
        ordersBox.append(el('p', { class: 'note' }, t('empty')));
        return;
      }
      const statusLabel = (s) => (s === 'approved' ? t('orderApproved') : s === 'rejected' ? t('rejected') : t('pending'));
      ordersBox.append(...rows.map((o) => el('div', { class: 'row card' },
        el('span', {}, el('b', { dir: 'ltr' }, `#${o.id}`), el('small', {}, `${num(o.gems)} ${t('gems')} · ${usd(o.usd)} · ${o.phone || ''}`)),
        el('b', { class: `status ${o.status}` }, statusLabel(o.status)))));
    }).catch((err) => {
      ordersBox.replaceChildren(el('h3', {}, `🧾 ${t('myOrders')}`), el('p', { class: 'note err' }, cloudError(err, cloudLang())));
    });
  }

  return [
    el('h3', { class: 'section-title' }, `💎 ${t('gemsShop')}`),
    el('div', { class: 'cloud-board' }, el('h3', {}, `📱 ${t('phone')}`), phoneInput),
    el('div', { class: 'pack-grid' }, PACKS.map((pack, i) => {
      const orderBtn = btn(t('order'), (ev) => orderPack(pack, phoneInput, ev.currentTarget), `gold small ${i === PACKS.length - 1 ? 'shine' : ''}`);
      return el('div', { class: `pack ${pack.gems === 100 ? 'base' : ''}` },
        pack.discount ? el('i', { class: 'badge' }, `${t('discount')} ${pack.discount}%`) : el('i', { class: 'badge base' }, t('priceList')),
        img('rewards/gems.svg', 'pack-art'),
        el('b', { class: 'pack-gems' }, num(pack.gems)),
        el('small', {}, t('gems')),
        el('span', { class: 'pack-price' }, usd(pack.usd)),
        el('small', { class: 'per' }, `${usd(pack.perGem)} ${t('perGem')}`),
        orderBtn);
    })),
    el('p', { class: 'note' }, t('whatsappNote')),
    signed ? ordersBox : null,
  ];
}

function frameCard(f) {
  const p = me();
  const owned = (p.frames || []).includes(f.id);
  const equipped = p.frame === f.id;
  const runCloud = async (triggerBtn, fn) => {
    if (!requireCloudSignIn() || shopBusy) return;
    shopBusy = true;
    triggerBtn.disabled = true;
    try {
      await fn();
      go('shop');
    } catch (err) {
      toast(cloudError(err, cloudLang()));
      triggerBtn.disabled = false;
    } finally {
      shopBusy = false;
    }
  };

  const action = equipped
    ? btn('✓ ' + t('equipped'), (ev) => runCloud(ev.currentTarget, async () => {
      await updateCosmeticProfile({ frame: '' });
      p.frame = '';
      save();
    }), 'blue small')
    : owned
      ? btn(t('equip'), (ev) => runCloud(ev.currentTarget, async () => {
        await updateCosmeticProfile({ frame: f.id });
        p.frame = f.id;
        save();
      }), 'gold small')
      : btn(`💎 ${f.gems}`, (ev) => runCloud(ev.currentTarget, async () => {
        const res = await buyFrame(f.id);
        if (res?.profile) applyServerProfile(res.profile);
        sound.play('create');
        toast(t('bought'));
      }), 'gold small');

  return el('div', { class: `frame-card ${equipped ? 'equipped' : ''} ${owned ? 'owned' : ''}` },
    avatar({ avatar: p.avatar, frame: f.id, name: f[db.settings.lang === 'en' ? 'en' : 'ar'] }, equipped ? 'equipped' : ''),
    el('strong', {}, f[db.settings.lang === 'en' ? 'en' : 'ar']),
    owned ? el('small', { class: 'owned-tag' }, '✓ ' + t('owned')) : null,
    action);
}

function shop(){const user=getCloudState().user;return [el('div',{class:'community-panel'},el('h2',{},db.settings.lang==='en'?'Kingdom shop':'متجر المملكة'),btn(db.settings.lang==='en'?'Local tools':'أدوات الرحلة المحلية',()=>openLocalShop(),'blue'),btn(db.settings.lang==='en'?'Cloud account shop':'متجر الحساب السحابي',()=>user?openSupabaseShop(user.uid):openAccount(),'gold'))];}
function legacyShop() {
  const p = me();
  const pr = CONFIG.prices;
  const runServerBuy = async (triggerBtn, fn, msg = t('bought')) => {
    if (!requireCloudSignIn() || shopBusy) return;
    shopBusy = true;
    triggerBtn.disabled = true;
    try {
      const res = await fn();
      if (res?.profile) applyServerProfile(res.profile);
      sound.play('win');
      toast(typeof msg === 'function' ? msg(res) : msg);
      go('shop');
    } catch (err) {
      toast(cloudError(err, cloudLang()));
      triggerBtn.disabled = false;
    } finally {
      shopBusy = false;
    }
  };

  const card = (art, title, price, serverFn) =>
    el('div', { class: 'row card' }, img(art, 'ico'), el('span', {}, title),
      btn(`🪙 ${num(price)}`, (ev) => runServerBuy(ev.currentTarget, serverFn), 'gold small'));

  const chestRewardText = (res) => {
    const r = res?.reward || {};
    const parts = [];
    if (r.coins) parts.push(`+${r.coins} 🪙`);
    if (r.gems) parts.push(`+${r.gems} 💎`);
    if (r.booster) parts.push(`+${r.qty || 1} ${t(r.booster)}`);
    return `${t('won')} ${parts.join(' · ') || t('bought')}`;
  };

  const body = {
    boosters: () => {
      const bundle = Math.round((pr.hammer + pr.arrow + pr.cannon + pr.shuffle) * .75);
      return [
        card('ui_icons/gift', t('bundle'), bundle, () => buyBooster({ boosterKey: 'bundle', bundle: true })),
        ['hammer', 'arrow', 'cannon', 'shuffle'].map((k) =>
          card(`boosters/${k}`, `${t(k)} (${p.boosters[k] || 0})`, pr[k], () => buyBooster({ boosterKey: k }))),
        card('ui_icons/life-heart.svg', t('lives'), pr.lives, () => buyBooster({ boosterKey: 'lives' })),
      ];
    },
    chests: () => [
      el('h3', { class: 'section-title' }, `🎁 ${t('chests')}`),
      el('div', { class: 'row card' },
        img('ui_icons/gift', 'ico'),
        el('span', {}, el('b', {}, t('gift')), el('small', {}, '+100 🪙')),
        btn(t('claim'), (ev) => runServerBuy(ev.currentTarget, () => openChestServer('daily_gift'), chestRewardText), 'gold small')),
      el('div', { class: 'row card' },
        img('ui_icons/gift', 'ico'),
        el('span', {}, el('b', {}, t('silverChest')), el('small', {}, '🪙 / 💎 / 🧩')),
        btn(`🪙 ${num(500)}`, (ev) => runServerBuy(ev.currentTarget, () => openChestServer('silver_chest'), chestRewardText), 'gold small')),
      el('div', { class: 'row card' },
        img('rewards/gems.svg', 'ico'),
        el('span', {}, el('b', {}, t('royalChest')), el('small', {}, '🪙 / 💎 / 🧩')),
        btn('💎 25', (ev) => runServerBuy(ev.currentTarget, () => openChestServer('royal_chest'), chestRewardText), 'gold small')),
    ],
    gems: gemShop,
    frames: () => [
      el('h3', { class: 'section-title' }, `🖼 ${t('frames')}`),
      el('div', { class: 'frames-grid' }, FRAMES.map(frameCard)),
      el('p', { class: 'note' }, `${t('frame')}: ${t('equip')} / ✓ ${t('equipped')}`),
    ],
    coins: () => [
      el('h3', { class: 'section-title' }, `🪙 ${t('coinShop')}`),
      el('div', { class: 'row card' }, img('rewards/coin.svg', 'ico'), el('span', {}, `${t('coins')}: ${num(p.coins)}`)),
      CONFIG.coinPacks.map((pack, idx) => el('div', { class: 'row card' }, img('rewards/coin.svg', 'ico wide'),
        el('span', {}, `${num(pack.coins)} ${t('coins')}`),
        btn(`💎 ${pack.gems}`, (ev) => runServerBuy(ev.currentTarget, () => buyCoinPack(idx)), 'gold small'))),
    ],
  }[shopTab];

  return [
    el('h2', { class: 'ribbon' }, `Royal Ice ${t('shop')}`),
    tabs({ boosters: 'boostersTab', chests: 'chests', gems: 'gemsTab', frames: 'frames', coins: 'coinsTab' }, shopTab, (k) => { shopTab = k; go('shop'); }),
    body(),
  ];
}

function tabs(list, active, pick) {
  const items = Array.isArray(list) ? list.map((k) => [k, k]) : Object.entries(list);
  return el('div', { class: 'tabs' }, items.map(([k, label]) => btn(t(label), () => pick(k), `tab ${k === active ? 'selected' : ''}`)));
}
let clanTab = 'myTeam';

function memberRow(pl, i, action) {
  return el('div', { class: 'row member' }, el('b', { class: `rank r${i + 1}` }, `#${i + 1}`), avatar(pl),
    el('span', {}, el('strong', {}, pl.name), el('small', {}, `${pl.role === 'leader' ? '👑 Leader · ' : pl.role === 'co' ? 'Co-Leader · ' : ''}${t('helped')}: ${pl.helped || 0}`)), action);
}

function clans() {
  const fb = getCloudState();
  const container = el('div');

  if (!fb.configured) {
    return [
      tabs(['myTeam', 'friends', 'search'], clanTab, (k) => { clanTab = k; go('clans'); }),
      el('div', { class: 'cloud-board' }, el('p', { class: 'note err' }, t('cloudNone'))),
    ];
  }

  if (!fb.user) {
    return [
      tabs(['myTeam', 'friends', 'search'], clanTab, (k) => { clanTab = k; go('clans'); }),
      el('div', { class: 'cloud-board' },
        el('p', { class: 'note' }, t('cloudNeedSignIn')),
        btn(t('cloudSignIn'), () => openAccount(), 'gold small')),
    ];
  }

  const myUid = fb.user.uid;
  const p = me();
  const runAction = async (triggerBtn, fn, okMsg) => {
    if (triggerBtn) triggerBtn.disabled = true;
    try {
      await fn();
      const fresh=await syncProfileNow();
      if(fresh?.profile)applyServerProfile(fresh.profile);
      if (okMsg) toast(okMsg);
      go('clans');
    } catch (err) {
      toast(cloudError(err, cloudLang()));
      if (triggerBtn) triggerBtn.disabled = false;
    }
  };

  container.replaceChildren(el('p', { class: 'note dim' }, t('loading')));

  if (clanTab === 'myTeam') {
    if (!p.clanId) {
      container.replaceChildren(
        el('div', { class: 'cloud-board' },
          el('p', { class: 'note' }, t('evNoClanNote')),
          btn(t('search'), () => { clanTab = 'search'; go('clans'); }, 'gold small'),btn(t('createClan'),()=>openClanSettings(null,async()=>{const fresh=await syncProfileNow();if(fresh?.profile)applyServerProfile(fresh.profile);go('clans');}),'blue small')),
      );
    } else {
      Promise.all([
        getClanDetails(p.clanId),
        getClanMembers(p.clanId),
        getClanHelpRequests(p.clanId),
      ]).then(([clan, members, helps]) => {
        if (!clan) {
          container.replaceChildren(el('p', { class: 'note' }, t('evJoinFirst')));
          return;
        }
        const myMember = members.find((m) => m.uid === myUid);
        const myRole = myMember?.role || p.clanRole || 'member';
        const sorted = [...members].sort((a, b) => (b.helped || 0) - (a.helped || 0));

        const helpCards = helps
          .filter((h) => h.status === 'open' && (h.helpers || []).length < (h.max || 5))
          .map((h) => {
            const alreadyHelped = (h.helpers || []).includes(myUid);
            const isMine = h.uid === myUid;
            return el('div', { class: 'row card' },
              el('span', {}, el('b', {}, h.name || h.uid), el('small', {}, `❤ ${(h.helpers || []).length}/${h.max || 5}`)),
              isMine || alreadyHelped
                ? el('small', { class: 'note' }, isMine ? t('me') : t('sent'))
                : btn(`❤ ${t('sendLife')}`, (ev) => runAction(ev.currentTarget, () => sendClanHelp(clan.id, h.id), t('heartSent')), 'blue small'));
          });

        const memberCards = sorted.map((m, i) => {
          const actBox = el('div', { class: 'row wrap' });
          if (m.uid !== myUid) {
            if (myRole === 'leader') {
              actBox.append(
                btn(db.settings.lang==='en'?'Transfer leadership':'نقل القيادة',()=>{let used=false;const confirm=modal(t('settings'),[el('p',{},`${db.settings.lang==='en'?'Transfer leadership to':'نقل القيادة إلى'} ${m.name||m.uid}؟`),btn(t('ok'),(ev)=>{if(used)return;used=true;runAction(ev.currentTarget,()=>transferClanLeadership(clan.id,m.uid),'✓').finally(()=>{confirm.close();});},'gold')]);},'blue small'),
                m.role === 'co'
                  ? btn(t('demoteMember'), (ev) => runAction(ev.currentTarget, () => setClanMemberRole(clan.id, m.uid, 'member'), '✓'), 'blue small')
                  : btn(t('promoteCo'), (ev) => runAction(ev.currentTarget, () => setClanMemberRole(clan.id, m.uid, 'co'), '✓'), 'gold small'),
              );
            }
            if (myRole === 'leader' || (myRole === 'co' && m.role === 'member')) {
              actBox.append(btn(t('kick'), (ev) => runAction(ev.currentTarget, () => kickClanMember(clan.id, m.uid), '✓'), 'blue small'));
            }
          }
          return memberRow({ ...m, name: m.name || m.uid }, i, actBox.childElementCount ? actBox : null);
        });

        container.replaceChildren(
          el('div', { class: 'clan-flag' },
            img('hud_elements/clanflag', 'bg'),
            el('h2', {}, `${CLAN_BADGES[clan.badge||0]||CLAN_BADGES[0]} ${clan.name}`),
            el('p',{},clan.description||''),
            el('small',{},`${clan.isOpen===false?'🔒':'🌐'} · ${t('level')} ${clan.minLevel||1}+`),
            el('p', {}, `${t('members')}: ${clan.memberCount || sorted.length}/50 · ${t('score')}: ${num(clan.score || 0)}`)),
          el('div', { class: 'clan-actions' },
            myRole === 'leader' ? btn(t('settings'),()=>openClanSettings(clan,()=>go('clans')),'gold small') : null,
            btn(`❤ ${t('requestHelp')}`, (ev) => runAction(ev.currentTarget, () => requestClanHelp(), t('helpRequested')), 'gold small'),
            btn(`🚪 ${t('leaveClan')}`, (ev) => runAction(ev.currentTarget, () => leaveClan(), '✓'), 'blue small')),
          helpCards.length ? el('h3', { class: 'section-title' }, `❤ ${t('helpRequests')}`) : null,
          ...helpCards,
          el('h3', { class: 'section-title' }, `👥 ${t('members')}`),
          ...memberCards,
        );
        if(['leader','co'].includes(myRole)){const requests=el('div');container.append(requests);getClanJoinRequests(clan.id).then(rows=>{if(!container.isConnected)return;requests.replaceChildren(el('h3',{},db.settings.lang==='en'?'Join requests':'طلبات الانضمام'),...rows.map(r=>el('div',{class:'row card'},el('span',{},r.name||r.uid),btn('✓',(ev)=>runAction(ev.currentTarget,()=>reviewClanJoin(clan.id,r.uid,'accepted'),'✓'),'gold small'),btn('✕',(ev)=>runAction(ev.currentTarget,()=>reviewClanJoin(clan.id,r.uid,'rejected'),'✓'),'blue small'))));}).catch(err=>{requests.textContent=cloudError(err,cloudLang());});}
      }).catch((err) => container.replaceChildren(el('p', { class: 'note err' }, cloudError(err, cloudLang()))));
    }
  } else if (clanTab === 'friends') {
    Promise.all([
      listFriends(50),
      listIncomingRequests(30),
      listOutgoingRequests(30),
      listBlockedUsers(30),
      listDiscoverablePlayers(25),
    ]).then(([friends, incoming, outgoing, blocked, players]) => {
      const friendSet = new Set(friends.map((f) => f.uid));
      const blockedSet = new Set(blocked.map((b) => b.uid));
      const outgoingSet = new Set(outgoing.map((r) => r.toUid));
      const incomingSet = new Set(incoming.map((r) => r.fromUid));

      const parts = [];
      if (incoming.length) {
        parts.push(el('h3', { class: 'section-title' }, `📩 ${t('friendRequests')}`));
        parts.push(...incoming.map((r) => el('div', { class: 'row card' },
          avatar({ name: r.fromName || r.fromUid, avatar: 3 }),
          el('span', {}, el('b', {}, r.fromName || r.fromUid)),
          el('div', { class: 'row wrap' },
            btn(t('accept'), (ev) => runAction(ev.currentTarget, () => respondFriendRequest(r.id, 'accept'), '✓'), 'gold small'),
            btn(t('reject'), (ev) => runAction(ev.currentTarget, () => respondFriendRequest(r.id, 'reject'), '✓'), 'blue small')))));
      }

      if (outgoing.length) {
        parts.push(...outgoing.map((r) => el('div', { class: 'row card' },
          avatar({ name: r.toName || r.toUid, avatar: 3 }),
          el('span', {}, el('b', {}, r.toName || r.toUid), el('small', {}, t('pending'))),
          btn(t('cancel'), (ev) => runAction(ev.currentTarget, () => respondFriendRequest(r.id, 'cancel'), '✓'), 'blue small'))));
      }

      parts.push(el('h3', { class: 'section-title' }, `🤝 ${t('friends')} (${friends.length})`));
      if (!friends.length) parts.push(el('p', { class: 'note' }, t('empty')));
      else {
        parts.push(...friends.map((f) => el('div', { class: 'row card' },
          avatar({ name: f.name || f.uid, avatar: f.avatar ?? 3 }),
          el('span', {}, el('b', {}, f.name || f.uid)),
          el('div', { class: 'row wrap' },
            btn(t('chat'), () => go('chat'), 'gold small'),
            btn(t('removeFriend'), (ev) => runAction(ev.currentTarget, () => removeFriend(f.uid), '✓'), 'blue small'),
            btn(t('block'), (ev) => runAction(ev.currentTarget, () => blockUser(f.uid), '✓'), 'blue small')))));
      }

      const candidates = players.filter((pl) => pl.uid !== myUid && !friendSet.has(pl.uid) && !blockedSet.has(pl.uid));
      parts.push(el('h3', { class: 'section-title' }, `🌟 ${t('discoverPlayers')}`));
      parts.push(...candidates.slice(0, 15).map((pl) => el('div', { class: 'row card' },
        avatar({ name: pl.name || pl.uid, avatar: pl.avatar ?? 3, frame: pl.frame }),
        el('span', {}, el('b', {}, pl.name || pl.uid), el('small', {}, `⭐ ${num(pl.stars || 0)} · Lv ${pl.level || 1}`)),
        el('div', { class: 'row wrap' },
          outgoingSet.has(pl.uid) || incomingSet.has(pl.uid)
            ? el('small', { class: 'note' }, t('pending'))
            : btn(t('sendRequest'), (ev) => runAction(ev.currentTarget, () => sendFriendRequest(pl.uid), t('requestSent')), 'gold small'),
          btn(t('block'), (ev) => runAction(ev.currentTarget, () => blockUser(pl.uid), '✓'), 'blue small')))));

      if (blocked.length) {
        parts.push(el('h3', { class: 'section-title' }, `🚫 ${t('blockedUsers')}`));
        parts.push(...blocked.map((b) => el('div', { class: 'row card' },
          el('span', { dir: 'ltr' }, b.uid),
          btn(t('unblock'), (ev) => runAction(ev.currentTarget, () => unblockUser(b.uid), '✓'), 'blue small'))));
      }

      container.replaceChildren(...parts.filter(Boolean));
    }).catch((err) => container.replaceChildren(el('p', { class: 'note err' }, cloudError(err, cloudLang()))));
  } else {
    const clanNameInput = el('input', { class: 'field', placeholder: t('clanName'), maxlength: 30, 'aria-label': t('clanName') });
    const searchInput = el('input', { class: 'field', placeholder: t('search'), 'aria-label': t('search') });
    const listBox = el('div');

    listClans(30).then((rows) => {
      const draw = (q = '') => {
        const needle = q.trim().toLowerCase();
        const filtered = rows.filter((c) => (c.name || '').toLowerCase().includes(needle));
        if (!filtered.length) {
          listBox.replaceChildren(el('p', { class: 'note' }, t('cloudEmpty')));
          return;
        }
        listBox.replaceChildren(...filtered.map((cl) => el('div', { class: 'row card' },
          img('ui_icons/shield', 'ico'),
          el('span', {}, el('b', {}, cl.name || cl.id), el('small', {}, `👥 ${num(cl.memberCount || 0)}/50 · ⭐ ${num(cl.score || 0)}`)),
          p.clanId === cl.id
            ? el('b', {}, t('joined'))
            : btn(cl.isOpen===false?(db.settings.lang==='en'?'Request to join':'طلب انضمام'):`${t('join')}${(cl.minLevel||1)>p.level?' · '+t('level')+' '+cl.minLevel:''}`, (ev) => runAction(ev.currentTarget, () => (cl.isOpen===false?requestClanJoin(cl.id):joinClan(cl.id)).then(() => {if(cl.isOpen!==false) clanTab = 'myTeam';}), '✓ ' + (cl.name || cl.id)), 'gold small',{disabled:(cl.minLevel||1)>p.level}))));
      };
      searchInput.addEventListener('input', (e) => draw(e.target.value));
      draw();
      container.replaceChildren(
        el('div', { class: 'cloud-board' },
          el('h3', {}, `🛡 ${t('createClan')}`),
          clanNameInput,
          btn(t('createClan'), () => openClanSettings(null,async()=>{const fresh=await syncProfileNow();if(fresh?.profile)applyServerProfile(fresh.profile);clanTab='myTeam';go('clans');})          , 'gold small')),
        searchInput,
        listBox,
      );
    }).catch((err) => container.replaceChildren(el('p', { class: 'note err' }, cloudError(err, cloudLang()))));
  }

  return [
    tabs(['myTeam', 'friends', 'search'], clanTab, (k) => { clanTab = k; go('clans'); }),
    container,
  ];
}

let boardTab = 'players';
function leaders() {
  const pic = (x) => (x.avatar !== undefined ? avatar(x) : img('ui_icons/shield', 'avatar'));
  const box = el('div');
  if (!isCloudSignedIn()) {
    box.append(el('div', { class: 'cloud-board' },
      el('p', { class: 'note' }, t('cloudNeedSignIn')),
      btn(t('cloudSignIn'), () => openAccount(), 'gold small')));
  } else {
    box.append(el('p', { class: 'note dim' }, t('loading')));
    const req = boardTab === 'players' ? fetchLeaderboard(30) : listClans(30);
    req.then((rows) => {
      const list = boardTab === 'players'
        ? rows.map((r) => ({ name: r.name || r.uid, value: r.stars || 0, avatar: r.avatar ?? 3, frame: r.frame || '' }))
        : rows.map((c) => ({ name: c.name || c.id, value: c.score || 0 }));
      if (!list.length) {
        box.replaceChildren(el('p', { class: 'note' }, t('cloudEmpty')));
        return;
      }
      box.replaceChildren(
        el('div', { class: 'podium', dir: 'ltr' },
          [1, 0, 2].map((i) => list[i] && el('div', { class: `step p${i + 1}` }, pic(list[i]), el('strong', {}, list[i].name), el('span', {}, num(list[i].value)), el('b', {}, `#${i + 1}`)))),
        ...list.slice(3).map((x, i) => el('div', { class: 'row card' }, el('b', {}, `#${i + 4}`), pic(x), el('span', {}, x.name), el('b', {}, num(x.value)))),
      );
    }).catch((err) => box.replaceChildren(el('p', { class: 'note err' }, cloudError(err, cloudLang()))));
  }
  return [tabs(['players', 'teams'], boardTab, (k) => { boardTab = k; go('leaders'); }), box];
}

const OPT = {
  quality: [['low', 'low'], ['medium', 'medium'], ['high', 'high']],
  anim: [['off', 'off'], ['reduced', 'reduced'], ['full', 'full']],
  fps: [[30, '30'], [60, '60']],
  theme: [['ice', 'themeIce'], ['royal', 'themeRoyal'], ['night', 'themeNight']],
};

export function openSettings() {
  const s = db.settings, p = me();
  const body = el('div', { class: 'settings' });
  const line = (label, control) => el('div', { class: 'row' }, el('span', {}, label), control);
  const rebuild = () => body.replaceChildren(...sections());

  const toggle = (k) => {
    const b = btn(s[k] ? 'ON' : 'OFF', () => {
      s[k] = !s[k]; save(); sound.syncMusic();
      if (k === 'music') refreshMusicBtn();
      if (k === 'power' || k === 'contrast') { setPref(k, s[k]); rebuild(); return; }
      b.textContent = s[k] ? 'ON' : 'OFF'; b.classList.toggle('on', s[k]);
    }, `toggle ${s[k] ? 'on' : ''}`, { 'aria-label': t(k) });
    return b;
  };
  const seg = (key) => {
    const wrap = el('div', { class: 'seg' });
    const paint = () => OPT[key].forEach(([v], i) => wrap.children[i].classList.toggle('on', String(db.settings[key]) === String(v)));
    OPT[key].forEach(([v, label]) => wrap.append(btn(t(label), () => { setPref(key, v); paint(); if (key === 'theme') go(); }, 'seg-btn', { 'aria-label': t(key) })));
    paint();
    return wrap;
  };

  const volumeSlider=(key,label)=>{
    const slider=el('input',{type:'range',min:0,max:100,step:1,value:Math.round((Number(s[key])||0)*100),'aria-label':label});
    slider.addEventListener('input',()=>{s[key]=Number(slider.value)/100;sound.syncVolumes();});slider.addEventListener('change',save);return line(label,slider);
  };
  const adminSlot = el('div', { class: 'row wrap' });
  let m = null;

  const sections = () => [
    el('h3', {}, `🔊 ${t('audio')}`),
    volumeSlider('musicVolume',s.lang==='en'?'Music volume':'مستوى الموسيقى'),
    volumeSlider('sfxVolume',s.lang==='en'?'Effects volume':'مستوى المؤثرات'),
    line(t('music'), toggle('music')),
    line(t('sfx'), toggle('sfx')),
    line(t('vibration'), toggle('vibration')),
    btn(s.lang==='en'?'Music credits':'مصادر الموسيقى وحقوقها',()=>modal(s.lang==='en'?'Music credits':'حقوق موسيقى اللعب',[el('p',{},'Kevin MacLeod (incompetech.com)'),...GAMEPLAY_MUSIC.map(track=>el('p',{},track.title)),el('p',{},'Licensed under Creative Commons: By Attribution 3.0 — unmodified recordings.'),el('a',{href:'https://creativecommons.org/licenses/by/3.0/',target:'_blank',rel:'noopener noreferrer'},'CC BY 3.0'),el('a',{href:'assets/audio/gameplay-music/CREDITS.md',target:'_blank',rel:'noopener noreferrer'},s.lang==='en'?'Full sources and credits':'المصادر والنسب الكامل')]),'blue small'),
    el('h3', {}, `🎛 ${t('display')}`),
    line(t('quality'), seg('quality')),
    line(t('animations'), seg('anim')),
    line(t('contrast'), toggle('contrast')),
    el('h3', {}, `🔔 ${t('notifications')}`),
    line(t('notifications'), toggle('notifications')),
    el('h3', {}, `☁️ ${t('cloudTitleShort')}`),
    (() => {
      const c = cloudState();
      return btn(c.configured ? `☁️ ${t('cloudTitle')} — ${cloudStatus()}` : `☁️ ${t('cloudNone')}`, () => { m.close(); openAccount(); }, 'blue small');
    })(),
    isCloudSignedIn()?btn(s.lang==='en'?'Notifications':'الإشعارات',openInbox,'blue small'):null,
    adminSlot,
    !cloudState().isAdmin&&isCloudSignedIn()?btn(s.lang==='en'?'Developer access':'وصول المطور',async()=>{const {openAdmin}=await import('./admin.js');openAdmin();},'blue small'):null,
    btn(`${t('language')}: ${s.lang === 'en' ? 'English' : 'العربية'}`, () => { s.lang = s.lang === 'en' ? 'ar' : 'en'; save(); document.documentElement.dir = s.lang === 'en' ? 'ltr' : 'rtl'; go(); openSettings(); }),
    btn(t('support'), () => {
      if (!requireCloudSignIn()) return;
      const area = el('textarea', { class: 'field', rows: 3, maxlength: 500, 'aria-label': t('reason') });
      const errEl = el('p', { class: 'note err' });
      let sending = false;
      const sendBtn = btn(t('send'), async () => {
        const text = area.value.trim();
        if (text.length < 3 || sending) return;
        sending = true;
        sendBtn.disabled = true;
        errEl.textContent = '';
        try {
          await submitReport({ context: 'support', reason: text });
          f.close();
          toast(t('reportSent'));
        } catch (err) {
          errEl.textContent = cloudError(err, cloudLang());
          sending = false;
          sendBtn.disabled = false;
        }
      }, 'gold');
      const f = modal(t('reason'), [area, errEl, sendBtn]);
    }),
    btn(t('saveProgress'),openCloudBackup),
    el('small', { class: 'note' }, `v${CONFIG.version}`),
  ];

  rebuild();
  m = modal(t('settings'), body);
  isCloudAdmin().then((ok) => {
    if (!ok || adminSlot.childElementCount) return;
    adminSlot.append(btn(s.lang==='en'?'3D treasure studio':'استوديو الكنوز ثلاثي الأبعاد',async()=>{(await import('../../src/chest/OpeningReview.js')).openOpeningReview();},'gold'));
    adminSlot.append(btn(s.lang==='en'?'Resource manager':'إدارة الموارد',async()=>{(await import('./resources.js')).openResources();},'gold'));
    adminSlot.append(btn(db.settings.lang==='en'?'Local developer tools':'لوحة التطوير المحلية',async()=>{const {openDeveloperTools}=await import('./developer-tools.js');openDeveloperTools();},'blue small'));
    adminSlot.append(btn('🛠 Admin · ☁️', async () => { const { openAdmin } = await import('./admin.js'); openAdmin(); }, 'gold'));
  }).catch(() => {});
  return m;
}
