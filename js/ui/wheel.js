// Server-authoritative Supabase wheel; no Firebase or local wallet writes.
import { CONFIG } from '../config/game.js';
import { db, log } from './store.js';
import { sound } from './sound.js';
import { el, img, btn, modal, toast } from './dom.js';
import { t } from './i18n.js';
import { PRIZES, landedIndex, FREE_MS } from '../core/wheel.js';
import {supabaseWheel,wheelMessage} from '../supabase/wheel.js';
import {openSupabaseAccount} from './supabase-account.js';

const COLORS = ['#123e58','#b57b3e','#174958','#925a4f','#123e58','#b57b3e','#174958','#744e75'];
const ICON = { coins: 'rewards/coin.svg', gems: 'rewards/gems.svg', lives: 'ui_icons/life-heart.svg', booster: 'boosters/hammer' };
const iconPath = (p) => (p.type === 'booster' ? `boosters/${p.booster}` : ICON[p.type]);
const prizeName = (p) => (p.type === 'coins' ? `${p.amount} ${t('coins')}`
  : p.type === 'gems' ? `${p.amount} ${t('gems')}`
  : p.type === 'booster' ? t(p.booster)
  : `${p.amount} ${t('hearts')}`);

const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export function openWheel() {
  const en=db.settings.lang==='en';let activeUid=null,cloudState=null,pendingIntent=null,loading=true,loadError='';let serverAt=0,receivedAt=0;
  const walletLine=el('p',{class:'note wheel-cloud-balance',role:'status'});
  let spinning = false, rotation = 0, closed = false;
  let spinRaf = 0, finishTimer = 0;
  let activeFinish = null;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wheel = el('div', { class: 'wheel', role: 'img', 'aria-label': t('wheel') });
  wheel.style.background = `conic-gradient(${PRIZES.map((_, i) => `${COLORS[i]} ${i * 45}deg ${(i + 1) * 45}deg`).join(',')})`;
  PRIZES.forEach((prize, i) => {
    wheel.append(el('div', { class: `arm${prize.jackpot ? ' jackpot' : ''}`, style: `transform:rotate(${i * 45 + 22.5}deg)` },
      el('div', { class: 'slot' },
        img(iconPath(prize), 'wheel-ico', prizeName(prize)),
        el('b', {}, prize.label),
        el('small', {}, t(prize.sub)))));
  });
  const pointer = el('div', { class: 'wheel-pointer', 'aria-hidden': 'true' });
  const pins=el('div',{class:'wheel-pins','aria-hidden':'true'},...Array.from({length:24},(_,i)=>el('i',{style:`--pin-angle:${i*15}deg`})));
  const stage = el('div', { class: 'wheel-stage' }, wheel, pins, pointer);

  const status = el('div', { class: 'wheel-status' });
  let spinBtn;
  const result = el('div', { class: 'wheel-result' });

  function acceptState(data){cloudState=data;serverAt=Number(data.serverNow);receivedAt=performance.now();}
  function freeLeft(){return cloudState?Math.max(0,Number(cloudState.nextFreeAt)-(serverAt+performance.now()-receivedAt)):0;}
  function paint(){
    const left=freeLeft();
    status.textContent=loading?(en?'Loading Supabase wheel…':'تحميل عجلة Supabase…'):loadError||(!activeUid?(en?'Sign in with your Supabase account':'سجّل الدخول بحساب Supabase'):pendingIntent?(en?'Unconfirmed spin — retry the same request':'لفة غير مؤكدة — أعد تأكيد الطلب نفسه'):left?`${t('nextFree')} ${clock(left)}`:t('freeReady'));
    status.classList.toggle('ready',!!activeUid&&!left&&!loadError);
    if(cloudState)walletLine.textContent=`Supabase · 🪙 ${cloudState.wallet.coins} · 💎 ${cloudState.wallet.gems} · ♥ ${cloudState.wallet.lives} · 🔨 ${cloudState.inventory.hammer}`;
    if(spinBtn){spinBtn.disabled=spinning||loading;spinBtn.replaceChildren(pendingIntent?(en?'Confirm pending spin':'تأكيد اللفة المعلقة'):!activeUid?(en?'Sign in':'تسجيل الدخول'):left?`${t('spinGems')} 💎 15`:`${t('spin')} ✦`);}
  }
  async function refresh(){
    loading=true;loadError='';paint();
    try{
      const uid=await supabaseWheel.user();if(closed)return;
      activeUid=uid;cloudState=null;pendingIntent=null;
      if(uid){const data=await supabaseWheel.state(uid);if(closed)return;acceptState(data);pendingIntent=supabaseWheel.pending(uid);}
    }catch(error){if(error?.name==='AuthSessionMissingError'){activeUid=null;cloudState=null;}else loadError=wheelMessage(error,en);}
    finally{loading=false;if(!closed)paint();}
  }

  function confetti() {
    const box = el('div', { class: 'confetti' });
    stage.append(box);
    for (let i = 0; i < 22; i++) {
      const s = el('i', { style: `--a:${(i / 22) * 360}deg;--d:${28 + Math.random() * 42}%;--t:${.5 + Math.random() * .5}s` });
      box.append(s);
    }
    setTimeout(() => box.remove(), 1400);
  }

  function showWin(prize, serverWallet) {
    log(`wheel: ${prize.id}`);
    result.replaceChildren(el('b', {}, `${t('won')} ${prizeName(prize)}`));
    result.classList.add('show');
    confetti();
    sound.play(prize.type === 'gems' ? 'create' : 'win');
  }

  function animateTo(idx, prize, serverWallet, demo=false) {
    result.classList.remove('show');
    const jitter = (Math.random() * 2 - 1) * 12;
    const desired = 360 * 5 + (((360 - (idx * 45 + 22.5) - (rotation % 360)) % 360) + 360) % 360 + jitter;
    rotation += desired;
    wheel.style.transition = reduced ? 'none' : 'transform 4.6s cubic-bezier(.14,.86,.08,1)';
    wheel.style.transform = `rotate(${rotation}deg)`;

    let last = landedIndex(rotation);
    const tick = () => {
      try {
        const m = new DOMMatrixReadOnly(getComputedStyle(wheel).transform);
        const deg = (Math.atan2(m.b, m.a) * 180) / Math.PI;
        const now = landedIndex(deg);
        if (now !== last) { last = now; sound.play('click');
          if (!reduced) pointer.animate([{rotate:'-14deg'},{rotate:'5deg'},{rotate:'0deg'}],{duration:110,easing:'ease-out'});
        }
      } catch { /* متصفح بلا DOMMatrix */ }
      if (!closed) spinRaf = requestAnimationFrame(tick);
    };
    if (!reduced) spinRaf = requestAnimationFrame(tick);

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(spinRaf);
      clearTimeout(finishTimer);
      wheel.removeEventListener('transitionend', finish);
      activeFinish = null;
      if (closed) return;
      spinning = false;
      if(demo){result.replaceChildren(el('b',{},db.settings.lang==='en'?'Motion preview — no reward or charge':'معاينة حركة — دون جائزة أو خصم'));result.classList.add('show');}
      else showWin(prize, null);
      paint();
    };
    activeFinish = finish;
    wheel.addEventListener('transitionend', finish, { once: true });
    finishTimer = setTimeout(finish, reduced ? 80 : 4900);
  }

  async function spin(paid=false){
    if(spinning||loading||closed)return;
    if(!activeUid){openSupabaseAccount();return;}
    const uid=activeUid;spinning=true;paint();
    try{
      const res=await supabaseWheel.spin(uid,paid);
      if(closed)return;
      if(await supabaseWheel.user()!==uid){spinning=false;loadError=wheelMessage({code:'ACCOUNT_CHANGED'},en);paint();return;}
      acceptState(res);pendingIntent=supabaseWheel.pending(uid);
      animateTo(res.prizeIndex,PRIZES[res.prizeIndex],null);
    }catch(error){spinning=false;if(!closed){try{pendingIntent=supabaseWheel.pending(uid);}catch{}loadError=wheelMessage(error,en);paint();}}
  }
  function requestSpin(){
    if(spinning||loading)return;
    if(pendingIntent)return spin(pendingIntent.paid);
    if(!activeUid)return spin(false);
    if(freeLeft()>0){const confirm=modal(en?'Confirm extra spin':'تأكيد لفة إضافية',[el('p',{},en?'Spend 15 gems from your Supabase wallet?':'خصم 15 جوهرة من محفظة Supabase؟'),btn(en?'Confirm · 15 gems':'تأكيد · 15 جوهرة',()=>{confirm.close();spin(true);},'gold')]);return;}
    spin(false);
  }
  spinBtn=btn(t('spin'),requestSpin,'gold spin-btn',{'aria-label':t('spin')});
  const body = el('div', { class: 'wheel-body' },
    el('div', { class: 'wheel-title' }, el('span', {}, '★'), t('wheel'), el('span', {}, '★')),
    stage, result, status, walletLine,spinBtn,
    btn(en?'Refresh account and result':'تحديث الحساب والنتيجة',()=>{if(!spinning)refresh();},'blue small'),
    btn(db.settings.lang==='en'?'Preview motion · no rewards':'جرّب الحركة · دون جوائز',()=>{
      if(spinning||closed)return;spinning=true;paint();animateTo(3,PRIZES[3],null,true);
    },'blue small',{'data-wheel-preview':'true'}),
    el('p', { class: 'note' }, en?'Supabase cloud wheel: free every 4 hours; extra spin 15 gems. Rewards belong to this Supabase wallet, not the local/Firebase wallet. Existing balances are not imported yet. Full lives prize converts to 120 coins.':'عجلة Supabase السحابية: مجانية كل 4 ساعات، والإضافية 15 جوهرة. الجوائز لمحفظة Supabase فقط، وليست المحفظة المحلية أو Firebase. الأرصدة القديمة لم تُنقل بعد. جائزة القلوب عند امتلائها تُعوّض بـ120 عملة.'));
  paint();
  const timer = setInterval(paint, 1000);
  const dialog=modal(t('wheel'), body, { onClose: () => {
    closed = true; clearInterval(timer); clearTimeout(finishTimer); cancelAnimationFrame(spinRaf);
    if (activeFinish) wheel.removeEventListener('transitionend', activeFinish);
  } });
  refresh();return dialog;
}
