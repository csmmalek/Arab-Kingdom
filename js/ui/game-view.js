import {createVisualNodePool} from '../core/visual-node-pool.js';
import {createPieceAnimations} from './piece-animations.js';
import {trialForId,trialLevel} from '../core/kingdom-trials.js';
import {saveTrialVictory} from './kingdom-trials.js';
import {loadLocalGarden,openGarden} from './garden.js';
import {createTimelineBatch} from '../core/timeline-batch.js';
import {recordLocalLoss} from './local-lives.js';
import {matchCue,PIECE_TINT} from './match-cue.js';
import {deferredSave} from './deferred-save.js';
import {submitRound} from '../cloud/rounds.js';
import {victoryArt,celebrateVictory} from './victory.js';
import {purchase} from '../core/economy.js';
import {createCascadeClock} from '../core/cascade-clock.js';
import {localExpedition} from './expedition.js';
import {bestMove} from '../core/ally.js';
import {loadLocalRound,saveLocalRound} from './local-round.js';
import {recordReplay} from '../core/replay.js';
import {saveReplay} from './replays.js';
import {BossGame,bossForId,bossLevel} from '../core/bosses.js';
import {guardianHud,saveBossVictory,guardianVictory} from './bosses.js';
import {kingdomForLevel} from '../core/kingdoms.js';
import {journeyOwner,saveJourneyResult,loadJournal,updateLocalWallet} from './journal.js';
import {awardGardenWin} from './garden.js';
import { boosterFX } from './booster-fx.js';
import { planEffects, FX_TIME, zapTargets, zapArrival } from './fx-timeline.js';
import { PIECE_TIME, travelFrames } from './piece-motion.js';
import { removalFrames } from './impact-motion.js';
import { obstacleLook } from './obstacle-art.js';
import { scenery } from './scenery.js';
import { Game, N } from '../core/engine.js';
import { generateLevel, TOTAL_LEVELS } from '../core/levels.js';
import {readConfigSnapshot,configuredLevel} from '../core/level-config.js';
import { BLOCKERS } from '../core/defs.js';
import { CONFIG } from '../config/game.js';
import { db, save, me, log, applyServerProfile } from './store.js';
import { sound } from './sound.js';
import { el, img, btn, modal, toast, closeAll, A } from './dom.js';
import { t } from './i18n.js';
// Clan events are deferred; do not call event services from gameplay.
const awardEventPoints=()=>Promise.resolve();
import { maxParticles, animOn } from './prefs.js';
import { openAccount } from './account.js';
import { getCloudState } from '../cloud/client.js';
import { buyBooster as buyBoosterServer, startLevelSessionServer, recordLevelResult, consumeInGameItem } from '../cloud/economy.js';
import { newRequestId } from '../cloud/validators.js';
import { cloudError } from '../cloud/errors.js';

const SPECIAL_ART = { rocketH: 'new-boosters/rocket-h.webp', rocketV: 'new-boosters/rocket-v.webp', propeller: 'new-boosters/propeller.webp', tnt: 'new-boosters/barrel.webp', light: 'new-boosters/light.webp' };
const BLOCK_ART = { ice1: 'match3_gems/ice1', ice2: 'match3_gems/ice2', snow: 'hud_elements/snow' };
const art = (type,hp,max) => obstacleLook(type,hp,max)||BLOCK_ART[type] || `blockers/${type}`;
const blockArt = (b) => (b.type === 'tray' ? `blockers/tray${Math.max(1, Math.min(3, b.hp))}` : art(b.type,b.hp,b.max));
export const goalArt = (type) => type === 'key' ? 'blockers/key' : type === 'tray' ? 'blockers/tray3' : BLOCKERS[type] ? art(type) : `match3_gems/${type}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export let current = null; // لاختبار المراحل من لوحة المشرف

export function startLevel(n, { onExit, test = false, startPieces = [], free = false, gardenPractice = false, bossId = null, onlineSession = null, sandboxGame = null, onMeasure = null, trialId = null }) {
  const boss=test&&gardenPractice?bossForId(bossId):null;
  const trial=test&&free&&!gardenPractice&&!onlineSession?trialForId(trialId):null;
  sound.setMusicScene('gameplay',{newRound:true});
  const sandbox=test&&free&&!gardenPractice&&!onlineSession&&!trial&&sandboxGame instanceof Game?sandboxGame:null;
  const config=onlineSession?readConfigSnapshot(onlineSession.configRevision,onlineSession.levelConfig):null;
  const level = sandbox?sandbox.level:trial?trialLevel(trial):boss?bossLevel(boss):onlineSession?configuredLevel(n,config.levelConfig,onlineSession.ruleset||1):generateLevel(n,db.overrides.levels?.[n],2);
  if(config)Object.assign(level,config);
  const sessionOwner=journeyOwner(), journalId=crypto.randomUUID();
  const localRound=!!(!onlineSession&&test&&gardenPractice&&!boss&&!startPieces.length&&!db.overrides.levels?.[n]);
  const restored=localRound?loadLocalRound(sessionOwner,n):null;
  const seed=trial?trial.seed:onlineSession?onlineSession.seed:((Date.now() % 1e9)^level.seed);
  const game = sandbox||restored?.game||(boss?new BossGame(boss,seed):new Game(level,seed,trial?1:onlineSession?onlineSession.lightPower:loadJournal(sessionOwner).streak.current>=10?2:1));
  if (startPieces.length&&!trial) game.addSpecials(startPieces);
  const measure=(label,fn)=>{if(!onMeasure)return fn();const began=performance.now();try{return fn();}finally{onMeasure(label,performance.now()-began);}};
  const p = test&&free&&!gardenPractice&&!onlineSession?{...me(),boosters:{hammer:99,arrow:99,cannon:99,shuffle:99}}:onlineSession?{...me(),boosters:{...onlineSession.inventory}}:test&&gardenPractice&&!boss?loadJournal(sessionOwner).wallet:me();
  const replayRecorder=!restored&&!boss&&!(test&&!gardenPractice)&&(onlineSession||!db.overrides.levels?.[n])?recordReplay(game,{level:n,seed,initial:startPieces}):null;
  let replaySaved=false;
  let journalSaved=false,cloudRoundPromise=null,advancing=false;
  function recordOutcome(){
    if(journalSaved || boss || (test&&!gardenPractice) || !['won','lost'].includes(game.status))return;
    if(!replaySaved&&journeyOwner()===sessionOwner){const replay=replayRecorder?.export();if(replay)replaySaved=saveReplay(sessionOwner,replay);}
    const won=game.status==='won';
    const stars=won?(game.moves>=level.moves*.3?3:game.moves>=level.moves*.1?2:1):0;
    journalSaved=saveJourneyResult(sessionOwner,{id:journalId,level:n,won,stars,movesLeft:Math.max(0,game.moves),local:!!(test&&gardenPractice)});
    if(onlineSession&&replayRecorder&&journeyOwner()===sessionOwner){const replay=replayRecorder.export();if(replay)cloudRoundPromise=submitRound(onlineSession,replay).then(()=>{toast(db.settings.lang==='en'?'Round verified and cloud rewards saved':'تم توثيق الجولة وحفظ المكافآت السحابية');return true;}).catch(error=>{toast(error.code==='outbox/pending'?(db.settings.lang==='en'?'Round saved in sync queue; open Sync status':'حُفظت الجولة في طابور المزامنة؛ راجع حالة المزامنة'):(db.settings.lang==='en'?'Cloud confirmation failed; check synchronization status. No cloud reward is promised.':'تعذر تأكيد الجولة؛ راجع حالة المزامنة. لا مكافأة سحابية دون تأكيد.'));return false;});}
    if(!journalSaved)toast(db.settings.lang==='en'?'Journey statistics could not be saved':'تعذر حفظ إحصاءات الرحلة');
  }
  let renderedCells=[];const clock=createCascadeClock(),cellUntil=new Float64Array(N*N),pieceUntil=new Map();let pumpTimer=0,presenting=false,paused=false;
  const locked=i=>performance.now()<Math.max(cellUntil[i]||0,pieceUntil.get(game.cells[i]?.piece?.id)||0);
  const lock=(i,until)=>{cellUntil[i]=Math.max(cellUntil[i]||0,until);const id=game.cells[i]?.piece?.id;if(id)pieceUntil.set(id,Math.max(pieceUntil.get(id)||0,until));};
  let busy = false, selected = null, tool = null, hintTimer = 0, finished = false, iceSent = false, started = !!restored?.started;

  const board = el('div', { class: 'board', dir: 'ltr' });
  const tiles = el('div', { class: 'layer' }), pieces = el('div', { class: 'layer' }), blocks = el('div', { class: 'layer' }), fxl = el('div', { class: 'layer fx' });
  board.append(tiles, pieces, blocks, fxl);
  const specialFX=boosterFX(fxl,board,N),matchAudio=matchCue();
  const movesNum = el('b', {}, String(game.moves));
  const goalBox = el('div', { class: 'goal-list' });
  const hint = el('div', { class: 'hintline', 'aria-live': 'polite' });
  const boosters = el('div', { class: 'boosters' });
  const guardian=boss?guardianHud(boss):null;
  const root = el('section', { class: `screen game${boss?' boss-game':''}` }, el('div',{class:'scenery reference-gameplay-scenery','aria-hidden':'true'},el('img',{src:'assets/gameplay/garden-castle.webp',alt:'',decoding:'async'})),
    el('header', { class: 'game-head' },
      el('div', { class: 'level-tag' }, el('b',{},trial?(db.settings.lang==='en'?trial.en:trial.ar):`${t('level')} ${n}`),el('small',{},trial?(db.settings.lang==='en'?'Local trial · no hearts':'تحدٍ محلي · بلا قلوب'):onlineSession?(db.settings.lang==='en'?'Cloud round':'جولة سحابية'):boss?(db.settings.lang==='en'?'Guardian':'الحارس'):gardenPractice?(db.settings.lang==='en'?'Kingdom journey':'رحلة المملكة'):(db.settings.lang==='en'?'Adventure':'المغامرة'))),
      el('div', { class: 'goals' }, el('small', {}, t('goals')), goalBox),
      el('div', { class: 'moves' }, el('small', {}, t('moves')), movesNum),btn('',pause,'reference-pause pausebtn',{'aria-label':t('paused')})),
    guardian?.root, el('div', { class: 'board-wrap' }, board), hint,
    el('footer', { class: 'game-foot' }, boosters));

  if(game.lightPower===2)root.classList.add('double-light-active');
  if(localRound){
    const loadout=localExpedition(sessionOwner);
    if(loadout.relic){root.classList.add('relic-equipped');root.style.setProperty('--relic-accent',loadout.relic.color);}
    const companionBtn=btn([img(`hud_elements/avatar${loadout.companion.avatar}`,'',''),el('span',{},db.settings.lang==='en'?'Guide':'المرافق')],()=>{
      if(busy||game.status!=='playing'||journeyOwner()!==sessionOwner||game.companionUsed)return;
      const move=bestMove(game);if(!move)return;
      clearTimeout(hintTimer);pieces.querySelectorAll('.hinting').forEach(node=>node.classList.remove('hinting'));
      for(const index of move)pieceNodes.get(game.cells[index]?.piece?.id)?.classList.add('hinting');
      game.companionUsed=true;companionBtn.disabled=true;persistLocalRound();
      toast(db.settings.lang==='en'?'Your companion suggests the highlighted move.':'يقترح مرافقك الحركة المضيئة.');
    },'blue small companion-skill',{'aria-label':db.settings.lang==='en'?'Companion advice, once per local round':'نصيحة المرافق، مرة في الجولة المحلية',disabled:game.companionUsed===true});
    root.querySelector('.game-foot').append(companionBtn);
  }

  if(boss)root.style.setProperty('--guardian-accent',boss.accent);
  const pos = (node, i) => { node.style.transform = `translate(${(i % N) * 100}%, ${Math.floor(i / N) * 100}%)`; };
  const pieceNodes = new Map(), blockNodes = new Map(), visualTimelines=new Set();
  const disposeTimelines=()=>{for(const timeline of visualTimelines)timeline.dispose();visualTimelines.clear();};
  // Keep our own handles: getAnimations() flushes pending style/animation work.
  const visualPool=createVisualNodePool(64);
  const pieceAnimations=createPieceAnimations(),cancelPieceAnimation=pieceAnimations.cancel,animatePiece=pieceAnimations.animate;
  let goalsSignature='';

  function renderGoals(goals) {
    const signature = JSON.stringify(goals);
    if (signature === goalsSignature) return;
    goalsSignature = signature;
    goalBox.replaceChildren(...goals.map((g) => el('div', { class: `goal${g.left<=0?' complete':''}` }, img(goalArt(g.type), '', g.type), el('span', {}, g.left > 0 ? String(g.left) : '✓'))));
  }
  function render(frame){return measure('render',()=>renderFrame(frame));}
  function renderFrame(frame) {
    renderedCells=frame.cells;
    const movement=new Map((frame.meta?.moves||[]).map(m=>[m.id,m]));
    movesNum.textContent = frame.moves;
    root.classList.toggle('last-moves',frame.moves>0&&frame.moves<=5);
    movesNum.parentElement.setAttribute('aria-label',`${t('moves')} ${frame.moves}`);
    guardian?.update(frame.cells,frame.boss);
    renderGoals(frame.goals);
    const alive = new Set(frame.cells.flatMap(cell=>cell.piece?[cell.piece.id]:[]));
    // Retire before allocation so a full-board clear can reuse nodes in this very
    // frame, rather than allocating 64 new ones then filling the pool too late.
    for (const [id, node] of pieceNodes) if (!alive.has(id)) { cancelPieceAnimation(node);if(node.firstChild)cancelPieceAnimation(node.firstChild);pieceNodes.delete(id);pieceUntil.delete(id);node.remove();visualPool.put(node.dataset.look,node); }
    const additions=document.createDocumentFragment(),animations=[],movementLocks=[],reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    frame.cells.forEach((cell, i) => {
      const piece = cell.piece;
      if (!piece) return;
      let node = pieceNodes.get(piece.id);
      const look = `${piece.color}|${piece.special}|${piece.key}`;
      if (!node) {
        node = visualPool.take(look)||el('div');
        node.className='cell piece';node.dataset.pieceId=String(piece.id);delete node.dataset.at;
        pos(node, frame.kind === 'fall' ? (i % N) - N : i);
        additions.append(node);
        pieceNodes.set(piece.id, node);

      }
      if (node.dataset.look !== look) {
        node.dataset.look = look;
        const pic = img(piece.special ? SPECIAL_ART[piece.special] : `match3_gems/${piece.color}`, `gem ${piece.special || ''}`, piece.special ? t(piece.special) : piece.color);
        node.replaceChildren(pic, ...(piece.key ? [img('blockers/key', 'keymark', 'key')] : []));
      }
      if (node.dataset.at !== String(i)) {
        const old = node.dataset.at === undefined ? null : Number(node.dataset.at);
        const fm=movement.get(piece.id),duration=frame.kind==='fall'&&fm?Math.round(100+Math.sqrt(fm.dist)*95):(PIECE_TIME[frame.kind]??PIECE_TIME.swap);
        movementLocks.push({id:piece.id,i,duration});
        node.dataset.at = i;
        cancelPieceAnimation(node);
        if(node.firstChild)cancelPieceAnimation(node.firstChild);
        pos(node, i);
        if (!reduced && (old !== null || frame.kind === 'fall')) {
          const from = fm?fm.fromR*N+fm.fromC:(old ?? i - N * 3);
          animations.push([node,travelFrames(from, i, frame.kind, N), {
            duration,
            easing: frame.kind === 'fall' ? 'cubic-bezier(.42,0,.9,.62)' : 'cubic-bezier(.2,.75,.25,1)',
          }]);
          // travelFrames already contains the landing rebound; no second animation per gem.
        }
      }
    });
    pieces.append(additions);
    const animationStart=performance.now();for(const m of movementLocks){const until=animationStart+m.duration;lock(m.i,until);pieceUntil.set(m.id,until);}
    // Submit animations after all piece content/position writes and one DOM insert.
    for(const args of animations)animatePiece(...args);

    const activeBlocks = new Set();
    frame.cells.forEach((cell, i) => {
      const b = cell.block || cell.over;
      if (!b) return;
      if (b.type === 'giant' && b.anchor !== i) return;
      const closed = b.type !== 'gate' || b.closed;
      const key = `${b.id}:${i}`;
      activeBlocks.add(key);
      let node = blockNodes.get(key);
      const look = `${b.type}:${b.hp}:${b.max}:${closed}`;
      if (!node) {
        node = el('div', { class: `cell blocker b-${b.type}` }, img(art(b.type, b.hp, b.max), '', b.type));
        blockNodes.set(key, node); blocks.append(node);
      }
      node.classList.toggle('open', !closed);
      node.title = boss&&b.type==='giant'?(db.settings.lang==='en'?boss.en:boss.ar):BLOCKERS[b.type][db.settings.lang === 'en' ? 'en' : 'ar'];
      if (node.dataset.look !== look) {
        node.dataset.look = look;
        const pic = node.firstElementChild;
        cancelPieceAnimation(pic);
        pic.src = A(art(b.type, b.hp, b.max));
      }
      node.dataset.at = i;
      node.dataset.hp = b.hp;
      node.style.setProperty('--hp-ratio', b.hp / b.max);
      node.classList.toggle('wounded', b.hp < b.max);
      if (b.max > 1 && b.type !== 'ice2') {
        let badge = node.querySelector('.hp');
        if (!badge) { badge = el('i', { class: 'hp' }); node.append(badge); }
        badge.textContent = b.hp;
      }
      // الصخرة 2×2 أكبر من الخلية، فنضعها بـ left/top
      if (b.type === 'giant') { node.style.left = `${(i % N) * 12.5}%`; node.style.top = `${Math.floor(i / N) * 12.5}%`; }
      else pos(node, i);
    });
    for (const [key, node] of blockNodes) if (!activeBlocks.has(key)) { node.remove(); blockNodes.delete(key); }
  }

  function particles(i) {if(animOn())specialFX.match(i,PIECE_TINT[renderedCells[i]?.piece?.color]);}
  function effects(list, decorations = true) {
    let duration = 0;
    for (const f of list) {
      if (!decorations && f.type === 'pop') continue;
      duration = Math.max(duration, specialFX.effect(f));
      if (f.type === 'pop' || f.type === 'crack') {
        if (f.type === 'pop' && fxl.childElementCount < 48 && !matchMedia('(prefers-reduced-motion: reduce)').matches) particles(f.cell);
        if(f.type==='crack'&&!BLOCKERS[f.blocker]?.royal)sound.play('crack');
      } else if (f.type === 'create') sound.play('create');
      else if (['row', 'col', 'fly'].includes(f.type)) { /* الصوت مع انطلاق المؤثر نفسه */ }
      else if (['blast', 'zap'].includes(f.type)) { /* الصوت مع لحظة الاصطدام */ }
      else if (f.type === 'shuffle') toast(t('shuffled'));
    }
    return duration;
  }
  async function present(frame) {
    if(frame.kind==='fall'||frame.kind==='swap'){render(frame);return root.isConnected;}
    specialFX.beginFrame();
    const plan = measure('effect-plan',()=>planEffects(frame.fx, N));
    const heroClear = frame.fx.some(f => ['blast', 'zap'].includes(f.type));
    const timeline=createTimelineBatch();visualTimelines.add(timeline);
    const later=(fn,delay)=>timeline.schedule(()=>{if(root.isConnected)fn();},delay);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const speed = reduced ? .12 : 1;
    // The canvas blast supplies the light flash; don't animate a repainting board shadow too.
    for (const { fx, start, carry } of plan.scheduled) later(() => effects([carry ? {...fx, carry} : fx]), start * speed);
    // One downloaded match sound per ordinary clear wave, not per tile.
    if(!heroClear&&frame.fx.some(f=>f.type==='pop')){
      const pops=frame.fx.filter(f=>f.type==='pop');
      later(()=>{const cue=matchAudio.next(frame.moves);sound.play(cue.name,cue);},Math.min(...pops.map(f=>plan.hits.get(f.cell)??0))*speed);
    }
    // The engine snapshot already owns the combo outcome; reveal its art one
    // target at a time as the pulse arrives, without changing engine or replay.
    if(frame.kind==='transform')for(const job of plan.scheduled){
      if(job.fx.type!=='zap')continue;
      zapTargets(job.fx).forEach((cell,index)=>later(()=>{
        const piece=frame.cells[cell]?.piece,node=piece&&pieceNodes.get(piece.id);
        if(!node||!piece.special)return;
        node.dataset.look=`${piece.color}|${piece.special}|${piece.key}`;
        node.replaceChildren(img(SPECIAL_ART[piece.special],`gem ${piece.special}`,t(piece.special)),...(piece.key?[img('blockers/key','keymark','key')]:[]));
        if(!reduced&&animOn())animatePiece(node.firstChild,[{transform:'scale(.6)',opacity:.6},{transform:'scale(1.14)',opacity:1,offset:.65},{transform:'scale(1)',opacity:1}],{duration:170,easing:'ease-out'});
      },(job.start+zapArrival(index,job.fx))*speed));
    }
    const nextPieces = new Set(frame.cells.flatMap((c) => c.piece ? [c.piece.id] : []));
    let last = plan.duration;
    for (const [id, node] of pieceNodes) {
      if (nextPieces.has(id)) continue;
      const cell = Number(node.dataset.at);
      const impact = plan.hits.get(cell) ?? (plan.scheduled.length ? FX_TIME.charge : 0);
      last = Math.max(last, impact);
      const gem = node.firstElementChild;
      if (gem) {
        // تشحن القطعة أولاً، ثم تتفتت بالضبط عند مرور الضربة.
        if (gem.matches('.rocketH,.rocketV,.tnt,.light,.propeller')) animatePiece(gem,[
          { transform: 'scale(1)', opacity: 1 },
          { transform: 'scale(1.13,.9)', opacity: 1, offset: .45 },
          { transform: 'scale(1)', opacity: 1, offset: .99 },
        ], { duration: Math.max(1, impact * speed), fill: 'forwards' });
        later(() => {
          cancelPieceAnimation(gem);
          animatePiece(gem,reduced ? [{ opacity: 1 }, { opacity: 0 }] : removalFrames(plan.impacts.get(cell), cell, N),
            { duration: 150 * speed, fill: 'forwards', easing: 'cubic-bezier(.2,.8,.3,1)' });
        }, impact * speed);
      }
    }
    for (const node of blocks.children) {
      const i = Number(node.dataset.at);
      const after = frame.cells[i].block || frame.cells[i].over;
      if (after && String(after.hp) === node.dataset.hp) continue;
      const impact = plan.hits.get(i) ?? 0;
      last = Math.max(last, impact);
      later(() => {
        const pic = node.firstElementChild;
        if (!pic) return;
        if (after) {
          pic.src = A(art(after.type, after.hp, after.max));
          const badge = node.querySelector('.hp');
          if (badge) badge.textContent = after.hp;
          node.style.setProperty('--hp-ratio', after.hp / after.max);
          node.classList.toggle('wounded', after.hp < after.max);
        }
        animatePiece(pic,[
          { transform: 'scale(1)', opacity: 1 },
          { transform: 'scale(1.13)', opacity: 1, offset: .3 },
          { transform: after ? 'scale(1)' : 'scale(1.35) rotate(8deg)', opacity: after ? 1 : 0 },
        ], { duration: 160 * speed, fill: 'forwards', easing: 'ease-out' });
      }, impact * speed);
    }
    for (const fx of frame.fx) {
      if (fx.type === 'pop' || fx.type === 'crack') later(() => effects([fx], !heroClear), (plan.hits.get(fx.cell) ?? 0) * speed);
      else if (fx.type === 'shuffle' || fx.type === 'bossPulse') effects([fx]);
    }
    if (plan.scheduled.length || frame.kind === 'clear') {
      await wait((last + 160) * speed);
      if (!root.isConnected) { timeline.dispose();visualTimelines.delete(timeline); return false; }
    }
    render(frame);
    await wait(((PIECE_TIME[frame.kind] ?? 20) + (frame.kind === 'fall' ? 90 : 0)) * speed);
    timeline.dispose();visualTimelines.delete(timeline);return root.isConnected;
  }
  function frameDuration(frame){
    if(frame.kind==='fall'){const moves=frame.meta?.moves;return moves?.length?Math.max(...moves.map(m=>Math.round(100+Math.sqrt(m.dist)*95))):20;}
    return PIECE_TIME[frame.kind]??20;
  }
  function schedulePump(){
    clearTimeout(pumpTimer);if(!root.isConnected||paused||finished||presenting)return;
    if(!game.hasPending()){busy=false;persistLocalRound();drawBoosters();armHint();if(game.status!=='playing')end();return;}
    busy=true;const phase=game._pending.phase==='clear'&&!game._pending.ctx.transformQueue?.length&&!game._pending.published?'resolveSwap':game._pending.phase;const due=clock.due(phase,performance.now());
    pumpTimer=setTimeout(async()=>{
      if(!root.isConnected||paused||finished)return;
      measure('engine-step',()=>game.stepCascade());await displayFrames();schedulePump();
    },Math.max(0,due-performance.now()));
  }
  async function displayFrames(){
    const frames=game.takeFrames();
    for(const frame of frames){
      if(!root.isConnected)return;
      const immediate=frame.kind==='fall'||frame.kind==='swap';
      presenting=!immediate||frames.length>1;
      if(!await present(frame))return;
      clock.reserve(performance.now()+(immediate?frameDuration(frame):0));
      if(frame.kind==='fall')sound.play('land');
      // Legacy endTurn/boss frames can contain several waves: preserve their order.
      if(frames.length>1&&frame.kind==='fall'&&frame.meta?.moves?.length)await wait(frameDuration(frame));
    }
    presenting=false;persistLocalRound();
  }
  async function run(){
    if(game.hasPending()){await displayFrames();schedulePump();return;}
    busy=true;presenting=true;
    for(const frame of game.takeFrames()){if(!await present(frame))return;if(frame.kind==='fall')await wait(frameDuration(frame));}
    presenting=false;busy=false;persistLocalRound();drawBoosters();armHint();if(game.status!=='playing')end();
  }
  function armHint() {
    clearTimeout(hintTimer);
    pieces.querySelectorAll('.hinting').forEach((n) => n.classList.remove('hinting'));
    if (!CONFIG.flags.idleHint) return;
    pieces.querySelectorAll('.combo').forEach((n) => n.classList.remove('combo'));
    game.cells.forEach((c, i) => {
      for (const j of [i % N < N - 1 ? i + 1 : -1, i + N]) if (c.piece?.special && game.cells[j]?.piece?.special) {
        pieceNodes.get(c.piece.id)?.classList.add('combo'); pieceNodes.get(game.cells[j].piece.id)?.classList.add('combo');
      }
    });
    hintTimer = setTimeout(() => {
      const [a, b] = game.possibleMoves()[0] || [];
      for (const i of [a, b]) pieceNodes.get(game.cells[i]?.piece?.id)?.classList.add('hinting');
    }, 5000);
  }
  function select(i) {
    pieces.querySelectorAll('.selected').forEach((n) => n.classList.remove('selected'));
    selected = i;
    if (i !== null) pieceNodes.get(game.cells[i].piece?.id)?.classList.add('selected');
  }
  const winReqId = newRequestId('win');
  const lifeReqId = newRequestId('life');
  let levelSessionId = '';
  let levelSessionPromise = null;

  function ensureLevelSession() {
    if (test || levelSessionId || levelSessionPromise) return levelSessionPromise;
    const fb = getCloudState();
    if (!fb.configured || !fb.user) return null;
    levelSessionPromise = startLevelSessionServer(n)
      .then((res) => {
        levelSessionId = res?.sessionId || '';
        return levelSessionId;
      })
      .catch((err) => {
        toast(cloudError(err, db.settings.lang));
        return '';
      });
    return levelSessionPromise;
  }

  ensureLevelSession();

  function takeLife() {
    if (started || test || free) return;
    started = true;
    const fb = getCloudState();
    if (!fb.configured || !fb.user) return;
    consumeInGameItem('life', '', lifeReqId)
      .then((res) => { if (res?.wallet) applyServerProfile({ uid: fb.user.uid, ...res.wallet }); })
      .catch((err) => toast(cloudError(err, db.settings.lang)));
  }

  function trySwap(a,b){
    if(paused||finished||presenting||locked(a)||locked(b))return false;
    clearTimeout(hintTimer);hint.textContent='';select(null);
    if(game.beginAction(a,b)){
      takeLife();if(a!==b)sound.play('swap');sound.vibrate();busy=true;
      const until=performance.now()+PIECE_TIME.swap;lock(a,until);lock(b,until);clock.swap(a===b?performance.now():until);
      for(const frame of game.takeFrames())render(frame);
      persistLocalRound();schedulePump();return true;
    }
    if(a!==b){sound.play('invalid');for(const [x,y]of[[a,b],[b,a]]){
      const d=`${((y%N)-(x%N))*25}% ${(Math.floor(y/N)-Math.floor(x/N))*25}%`;
      pieceNodes.get(game.cells[x]?.piece?.id)?.firstChild?.animate([{translate:'0 0'},{translate:d},{translate:'0 0'}],{duration:170});
    }}return false;
  }
  const cellAt = (e) => {
    const r = board.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * N), y = Math.floor(((e.clientY - r.top) / r.height) * N);
    return x >= 0 && x < N && y >= 0 && y < N ? y * N + x : null;
  };
  let down = null;
  board.addEventListener('pointerdown', (e) => {
    const i = cellAt(e);
    if (i === null || paused||finished||presenting||locked(i)||game.status !== 'playing') return;
    if (tool) {
      if (game.beginBooster(tool, i)) { spend(tool); run(); }
      tool = null; hint.textContent = ''; drawBoosters();
      return;
    }
    down = { i, x: e.clientX, y: e.clientY };
    board.setPointerCapture(e.pointerId);
  });
  board.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < board.clientWidth / N / 3) return;
    const horizontal = Math.abs(dx) > Math.abs(dy), a = down.i;
    const r = Math.floor(a / N) + (horizontal ? 0 : Math.sign(dy)), c = (a % N) + (horizontal ? Math.sign(dx) : 0);
    down = null;
    if (r >= 0 && r < N && c >= 0 && c < N) trySwap(a, r * N + c);
  });
  board.addEventListener('pointerup', () => {
    if (!down) return;
    const { i } = down;
    down = null;
    const piece = game.cells[i].piece;
    if (selected !== null && selected !== i && game.adjacent(selected, i)) trySwap(selected, i);
    else if (piece?.special) trySwap(i, i);
    else if (game.movable(game.cells[i])) { sound.play('click'); select(i); }
  });

  function spend(name) {
    takeLife();
    if(onlineSession){p.boosters[name]=Math.max(0,p.boosters[name]-1);return;}
    if(test&&gardenPractice&&!boss){updateLocalWallet(sessionOwner,w=>{if(w.boosters[name]<=0)return false;w.boosters[name]--;return true;});Object.assign(p,loadJournal(sessionOwner).wallet);return;}
    if (test) return;
    const fb = getCloudState();
    if (!fb.configured || !fb.user) return;
    consumeInGameItem('booster', name)
      .then((res) => { if (res?.wallet) applyServerProfile({ uid: fb.user.uid, ...res.wallet }); })
      .catch((err) => toast(cloudError(err, db.settings.lang)));
  }

  function drawBoosters() {
    if(boss||trial){boosters.replaceChildren(el('small',{},db.settings.lang==='en'?'Local challenge · use board combinations · no paid tools':'تحدٍ محلي · استخدم دمج القطع · دون أدوات مدفوعة'));return;}
    boosters.replaceChildren(...['hammer', 'arrow', 'cannon', 'shuffle'].map((name) => {
      const have = p.boosters[name] || 0;
      return el('button', { class: `booster ${tool === name ? 'active' : ''} ${have ? '' : 'empty'}`, type: 'button', onclick: () => {
        if (presenting||paused||finished||(busy&&name==='shuffle')) return;
        sound.play('click');
        if (!have) return buyBooster(name);
        if (name === 'shuffle') { if (game.beginBooster('shuffle')) { spend(name); run(); } return; }
        tool = tool === name ? null : name;
        hint.textContent = tool ? `${t(name)} — ${t('pickTarget')}` : '';
        drawBoosters();
      } }, img(`boosters/${name}`, '', t(name)), el('i', {}, have ? String(have) : '+'), el('small', {}, t(name)));
    }));
  }

  function buyBooster(name) {
    if(onlineSession){toast(db.settings.lang==='en'?'Buy cloud tools from the account shop before a round':'اشترِ أدوات الحساب من المتجر قبل بدء الجولة');return;}
    if(test&&gardenPractice&&!boss){const bought=updateLocalWallet(sessionOwner,w=>purchase(w,name,CONFIG)==='ok');if(!bought)toast(db.settings.lang==='en'?'Not enough local coins or save failed':'العملات المحلية غير كافية أو تعذر الحفظ');Object.assign(p,loadJournal(sessionOwner).wallet);drawBoosters();return;}
    const fb = getCloudState();
    if (!fb.configured || !fb.user) {
      toast(t('cloudNeedSignIn'));
      openAccount();
      return;
    }
    let busyBuy = false;
    modal(t(name), [el('p', {}, `🪙 ${CONFIG.prices[name]}`), btn(t('buy'), async () => {
      if (busyBuy) return;
      busyBuy = true;
      try {
        const res = await buyBoosterServer({ boosterKey: name });
        if (res?.wallet) applyServerProfile({ uid: fb.user.uid, ...res.wallet });
        closeAll();
        drawBoosters();
        toast(t('bought'));
      } catch (err) {
        toast(cloudError(err, db.settings.lang));
      } finally {
        busyBuy = false;
      }
    }, 'gold')]);
  }

  board.addEventListener('pointercancel',()=>{down=null;});
  let localLossSettled=false;
  function exit(next) { disposeTimelines();pieceAnimations.dispose();visualPool.clear();if(!onlineSession&&(!test||gardenPractice)&&game.status==='lost'&&!localLossSettled){localLossSettled=recordLocalLoss(journalId);if(!localLossSettled)toast(db.settings.lang==='en'?'Could not save heart loss':'تعذر حفظ خسارة القلب');}clearTimeout(pumpTimer);persistLocalRound(true); recordOutcome(); replayRecorder?.dispose(); specialFX.dispose(); clearTimeout(hintTimer); current = null; closeAll(); sound.setMusicScene('lobby'); onExit(next); }

  function pause() {
    if(presenting)return;paused=true;clearTimeout(pumpTimer);
    const m = modal(t('paused'), [
      btn(t('resume'), () => m.close(), 'gold'),
      btn(t('quit'), () => exit(), 'blue'),
    ],{onClose:()=>{paused=false;schedulePump();}});
  }

  function end() {
    if (finished) return;
    clearTimeout(hintTimer);
    if(sandbox){
      finished=true;const won=game.status==='won',en=db.settings.lang==='en';
      const result=modal(won?t('victory'):t('outMoves'),[el('p',{},en?'Draft test only · no hearts, currency, progress or rescue changes.':'اختبار مسودة فقط · لا تغيير للقلوب أو العملات أو التقدم أو الإنقاذ.'),btn(t('retry'),()=>exit(n),'gold'),btn(en?'Return to editor':'العودة إلى المحرر',()=>exit(),'blue')],{closable:false});
      if(won)celebrateVictory(result.root);else sound.play('lose');return;
    }
    if(trial){
      finished=true;const won=game.status==='won',en=db.settings.lang==='en';
      const saved=won?saveTrialVictory(sessionOwner,trial.id,game.moves):true;
      const result=modal(won?t('victory'):t('outMoves'),[won?victoryArt(game.moves>=trial.moves*.3?3:game.moves>=trial.moves*.1?2:1):null,el('p',{},won?(saved?(en?'Trial completed · local badge saved, no currency reward':'اكتمل التحدي · حُفظ الإنجاز المحلي دون مكافأة عملة'):(en?'Trial completed but saving failed':'اكتمل التحدي لكن تعذر حفظ الإنجاز')):(en?'Try a different combination. Hearts and balances are unchanged.':'جرّب دمجًا مختلفًا. القلوب والأرصدة لم تتغير.')),btn(t('retry'),()=>exit(n),'gold'),btn(en?'Back to trials':'عودة إلى التحديات',()=>exit(),'blue')],{closable:false});
      if(won)celebrateVictory(result.root);else sound.play('lose');return;
    }
    if (game.status === 'won') {
      finished = true;
      const coinsBeforeWin=loadJournal(sessionOwner).wallet.coins;
      recordOutcome();
      const localCoinsEarned=Math.max(0,loadJournal(sessionOwner).wallet.coins-coinsBeforeWin);
      if(boss&&!saveBossVictory(sessionOwner,boss.id))toast(db.settings.lang==='en'?'Guardian result could not be saved':'تعذر حفظ انتصار الحارس');
      const localGardenWin=gardenPractice&&test&&!boss;
      const gardenBefore=loadLocalGarden(`arab-kingdom-garden-v1:${sessionOwner}`).stars;
      if(localGardenWin&&!awardGardenWin(n,sessionOwner))toast(db.settings.lang==='en'?'Could not save garden star':'تعذر حفظ نجمة البناء');
      const gardenStarEarned=Math.max(0,loadLocalGarden(`arab-kingdom-garden-v1:${sessionOwner}`).stars-gardenBefore);
      const stars = game.moves >= level.moves * .3 ? 3 : game.moves >= level.moves * .1 ? 2 : 1;
      const coins = CONFIG.winCoins + game.moves * 5;
      let eventPts = 0;
      if (!test) {
        if(!awardGardenWin(n,sessionOwner))toast(db.settings.lang==='en'?'Building star could not be saved':'تعذر حفظ نجمة البناء');
        db.rescue = { level: n, count: 0 };
        if (n >= TOTAL_LEVELS) db.finishedAll = true;
        save();
        const fb = getCloudState();
        if (fb.configured && fb.user) {
          Promise.resolve(levelSessionId || ensureLevelSession())
            .then((sessionId) => {
              if (!sessionId) throw new Error('Level session unavailable.');
              return recordLevelResult({ level: n, won: true, stars, movesLeft: game.moves, sessionId }, winReqId);
            })
            .then((res) => { if (res?.wallet) applyServerProfile({ uid: fb.user.uid, ...res.wallet }); })
            .catch((err) => toast(cloudError(err, db.settings.lang)));
        }
        eventPts = awardEventPoints({ stars, moves: game.moves, ice: iceCleared() });
      }
      log(`win level ${n} stars ${stars}`);
      const victoryModal=modal(t('victory'), [victoryArt(stars),boss?guardianVictory(boss):null, el('p', {}, boss?(db.settings.lang==='en'?'Guardian defeated · local badge saved, no currency reward':'هُزم الحارس · وسام محلي بلا مكافآت عملة'):localGardenWin?(db.settings.lang==='en'?`★ +${gardenStarEarned} building star · 🪙 +${localCoinsEarned} local coins`:`★ +${gardenStarEarned} نجمة بناء · 🪙 +${localCoinsEarned} عملة محلية`):`🪙 +${coins}`),
        eventPts ? el('p', { class: 'note' }, `⚡ +${eventPts} ${t('evPoints')}`) : null,
        boss?btn(t('retry'),()=>exit(n),'gold'):n < TOTAL_LEVELS ? btn(t('next'), async () => {if(advancing)return;advancing=true;try{if(onlineSession&&(!cloudRoundPromise||!await cloudRoundPromise)){toast(db.settings.lang==='en'?'Cloud confirmation pending; return home or retry synchronization':'تأكيد الجولة معلّق؛ ارجع للرئيسية أو أعد المزامنة');return;}exit(n+1);}finally{advancing=false;}}, 'gold') : el('b', { class: 'soon-note' }, t('comingSoon')),
        localGardenWin?btn(db.settings.lang==='en'?'Build your kingdom':'ابنِ مملكتك',()=>{exit();openGarden(()=>onExit(n<TOTAL_LEVELS?n+1:n));},'blue',{'data-build-after-win':'true'}):null,
        btn(t('lobby'), () => exit(), 'blue')], { closable: false });
      celebrateVictory(victoryModal.root);
    } else {
      sound.play('lose');
      if (!test && !iceSent && iceCleared()) { iceSent = true; awardEventPoints({ won: false, stars: 0, moves: 0, ice: iceCleared() }); }
      finished = true;
      if(onlineSession){recordOutcome();modal(t('outMoves'),[btn(t('retry'),()=>exit(n),'gold'),btn(t('lobby'),()=>exit(),'blue')],{closable:false});return;}
      if(boss){
        modal(db.settings.lang==='en'?'The guardian held its ground':'صمد الحارس أمام الهجوم',[
          el('p',{},db.settings.lang==='en'?'Break the armor with specials, then strike the exposed core. Your campaign progress is unchanged.':'اكسر الدرع بالمساعدات، ثم اضرب القلب المكشوف. تقدم الحملة لم يتغير.'),
          btn(t('retry'),()=>exit(n),'gold'),btn(t('lobby'),()=>exit(),'blue')
        ],{closable:false});return;
      }
      if (db.rescue.level !== n) db.rescue = { level: n, count: 0 };
      db.rescue.count += 1;
      const streak = db.rescue.count;
      const bonus = streak >= 3 ? ['rocketH', 'propeller', 'light'] : streak === 2 ? ['propeller', 'rocketH'] : [];
      save();
      const label = streak >= 3 ? t('rescue3') : streak === 2 ? t('rescue2') : t('rescue1');
      const m = modal(t('outMoves'), [
        img('ui_icons/icecube', 'hero'),
        el('b', { class: 'rescue' }, label),
        bonus.length ? el('div', { class: 'rescue-pieces' }, bonus.map((s) => img(SPECIAL_ART[s], '', s))) : null,
        btn(t('continue'), () => {
          m.close();
          finished = false;
          game.status = 'playing';
          game.addMoves(5);
          game.addSpecials(bonus);
          save();
          game.snap([], 'end');
          run();
        }, 'gold'),
        btn(`🤝 ${t('coop')}`, () => { m.close(); exit(); import('./coop.js').then((mo) => mo.openCoop(n)); }, 'blue'),
        btn(t('retry'), () => exit(n), 'blue'),
        btn(t('giveUp'), () => exit(), 'blue'),
      ], { closable: false });
    }
  }

  let checkpointWarning=false;
  const checkpointWriter=deferredSave(()=>{
    if(!localRound||journeyOwner()!==sessionOwner)return;
    if(!saveLocalRound(sessionOwner,game,started)&&!checkpointWarning){checkpointWarning=true;toast(db.settings.lang==='en'?'Could not save local round.':'تعذر حفظ الجولة المحلية.');}
  });
  function persistLocalRound(flush=false){if(!localRound)return;if(flush)checkpointWriter.flush();else checkpointWriter.schedule();}
  const saveWhenHidden=()=>{if(document.hidden)persistLocalRound(true);};
  {
    // Every removed view (including cloud logout/navigation) owns its cleanup.
    if(localRound)document.addEventListener('visibilitychange',saveWhenHidden);
    queueMicrotask(()=>{
      if(!root.isConnected){document.removeEventListener('visibilitychange',saveWhenHidden);return;}
      persistLocalRound();
      if(restored)toast(db.settings.lang==='en'?'Resumed your saved local round.':'استؤنفت جولتك المحلية المحفوظة.');
      const observer=new MutationObserver(()=>{if(!root.isConnected){if(current?.game===game)current=null;disposeTimelines();pieceAnimations.dispose();visualPool.clear();persistLocalRound(true);document.removeEventListener('visibilitychange',saveWhenHidden);replayRecorder?.dispose();specialFX.dispose();clearTimeout(hintTimer);clearTimeout(pumpTimer);observer.disconnect();}});
      observer.observe(root.parentNode,{childList:true});
    });
  }

  const iceCount = () => game.cells.reduce((cnt, c) => cnt + (/^(ice|armored)/.test((c.over || c.block)?.type || '') ? 1 : 0), 0);
  const iceStart = iceCount();
  const iceCleared = () => Math.max(0, iceStart - iceCount());

  game.cells.forEach((c, i) => { if (!c.void) { const tile = el('div', { class: 'cell tile' }); pos(tile, i); tiles.append(tile); } });
  game.snap([], 'init');
  render(game.takeFrames().at(-1));
  drawBoosters();
  armHint();
  if (startPieces.length) {
    const specials = game.cells.filter((c) => c.piece?.special).map((c) => c.piece.id);
    sound.play('create');
    setTimeout(() => {
      specials.forEach((id, k) => {
        const node = pieceNodes.get(id);
        const gem = node?.firstChild;
        if (!gem) return;
        gem.animate([
          { transform: 'translateY(-320%) scale(.5)', opacity: 0, filter: 'brightness(2.4)' },
          { transform: 'translateY(0) scale(1.22)', opacity: 1, filter: 'brightness(1.9)', offset: .72 },
          { transform: 'translateY(0) scale(1)', opacity: 1, filter: 'brightness(1)' },
        ], { duration: 900, delay: k * 130, easing: 'cubic-bezier(.2,1.25,.35,1)', fill: 'both' });
        node.animate([{ filter: 'drop-shadow(0 0 0 #FBBF24)' }, { filter: 'drop-shadow(0 0 16px #FBBF24)' }, { filter: 'drop-shadow(0 0 0 #FBBF24)' }], { duration: 1100, delay: k * 130 });
      });
    }, 520);
  }
  if(game.hasPending())queueMicrotask(()=>schedulePump());
  current = {
    n, game,trySwap,inputState:()=>({presenting,paused,phase:game._pending?.phase,locks:[...cellUntil].map(t=>Math.max(0,t-performance.now())),barrier:clock.barrier-performance.now()}),
    win() { if (busy) return; game.status = 'won'; end(); },
    lose() { if (busy) return; game.moves = 0; game.status = 'lost'; end(); },
  };
  return root;
}
