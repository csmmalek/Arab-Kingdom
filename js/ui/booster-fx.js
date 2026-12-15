import {ROYAL_OBSTACLES} from '../core/royal-obstacles.js';
import {animOn,maxParticles} from './prefs.js';
import { propellerFrames } from './helper-motion.js';
import { el, img } from './dom.js';
import { sound } from './sound.js';
import { heroCanvas } from './hero-canvas.js';
import { FX_TIME, zapRelease } from './fx-timeline.js';
import { obstacleLook, obstacleFamily } from './obstacle-art.js';

export const BURST_ASSETS = ['explosion', 'ice_burst'].flatMap((kind) =>
  [0, 1, 2].map((i) => `assets/relics/fx/${kind}_${i}.${kind === 'explosion' ? 'webp' : 'png'}`));

export function boosterFX(layer, board, size = 8) {
  const hero = heroCanvas(layer, size);
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const point = (i) => [((i % size) + .5) * 100 / size, (Math.floor(i / size) + .5) * 100 / size];
  let particlesLeft = maxParticles()*8, lastShake = -Infinity, disposed = false;
  const timers = new Set(), animations = new Set(), rotorStops = new Set();
  function beginFrame() { particlesLeft = maxParticles()*8; }
  function animate(node, frames, ms = 500, options = {}) {
    // لا نحذف صاروخًا أو مروحة قيد الطيران لإفساح مكان لشرارات جديدة.
    const hero = node.matches('.boost-rocket,.boost-propeller,.boost-orb,.boost-tnt-prime');
    if (disposed || layer.childElementCount >= (hero ? 140 : 100)) return null;
    layer.append(node);
    const animation = node.animate(reduced() ? [{ opacity: .5 }, { opacity: 0 }] : frames,
      { easing: 'ease-out', ...options, duration: reduced() ? 100 : ms, delay: reduced() ? 0 : options.delay || 0 });
    animations.add(animation);
    animation.onfinish = animation.oncancel = () => { animations.delete(animation); node.remove(); };
    return animation;
  }
  const at = (cls, i) => {
    const [x, y] = point(i);
    return el('div', { class: `boost-fx ${cls}`, style: `left:${x}%;top:${y}%` });
  };
  const later = (fn, ms) => {
    if (disposed) return;
    const timer = setTimeout(() => { timers.delete(timer); if (!disposed && board.isConnected) fn(); }, reduced() ? ms * .12 : ms);
    timers.add(timer);
  };
  function dispose() {
    disposed = true;
    hero.dispose();
    rotorStops.forEach(stop=>stop()); rotorStops.clear();
    timers.forEach(clearTimeout); timers.clear();
    [...animations].forEach((animation) => animation.cancel()); animations.clear();
    layer.replaceChildren();
  }
  function ring(i, large = false) {
    animate(at('boost-ring', i), [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 },
      { transform: `translate(-50%,-50%) scale(${large ? 5 : 2})`, opacity: 0 }], 550);
  }
  function charge(i) {
    animate(at('boost-charge', i), [{ transform: 'translate(-50%,-50%) scale(1.8)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(.5)', opacity: .9 }], FX_TIME.charge);
  }
  function kick(strength = 1, screen = false) {
    if (!animOn() || reduced() || performance.now() - lastShake < 180) return;
    lastShake = performance.now();
    const target=screen?(board.closest('.game')||board):board;
    const shake=target.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${4 * strength}px,${-3 * strength}px)` },
      { transform: `translate(${-3 * strength}px,${2 * strength}px)` }, { transform: 'translate(0,0)' }], { duration: 200 });
    animations.add(shake);shake.onfinish=shake.oncancel=()=>animations.delete(shake);
  }
  function fragments(i, material = 'ice', count = 8) {
    if (reduced()) return;
    const actual = Math.min(count, particlesLeft); particlesLeft -= actual;
    for (let k = 0; k < actual; k++) {
      const angle = k * Math.PI * 2 / Math.max(actual, 1);
      const dx = Math.cos(angle) * (25 + Math.random() * 40), dy = Math.sin(angle) * 38;
      animate(at(`material-chip material-${material}`, i), [
        { transform: 'translate(-50%,-50%) rotate(0) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * .7}px),calc(-50% + ${dy - 20}px)) rotate(100deg)`, opacity: 1, offset: .5 },
        { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy + 40}px)) rotate(240deg) scale(.2)`, opacity: 0 },
      ], 560);
    }
  }
  function dust(i, material) {
    if (particlesLeft <= 0 || reduced()) return;
    particlesLeft--;
    animate(at(`impact-dust dust-${material}`, i), [{ opacity: .65, transform: 'translate(-50%,-50%) scale(.3)' },
      { opacity: 0, transform: 'translate(-50%,-70%) scale(2.3)' }], 650);
  }
  function crack(f) {
    const family = obstacleFamily(f.blocker) || 'ice';
    const material = ROYAL_OBSTACLES[f.blocker]?.material || (family === 'crate' ? 'wood' : ['stone', 'metal', 'chain'].includes(family) ? family : family === 'candle' ? 'wax' : 'ice');
    if(ROYAL_OBSTACLES[f.blocker]){
      const stage=Math.max(0,(f.max||1)-f.hp),pitch=Math.min(1.2,2**(stage*1.5/12));
      const cue={wood:'hammer',metal:'combo',stone:'hammer',ice:'crack',glass:'crack',honey:'land',slime:'land',leaf:'create',paper:'create',magic:'zapTick'}[material]||'crack';
      sound.play(f.destroyed&&['ice','glass'].includes(material)?'shatter':cue,{pitch,volume:f.destroyed?1:.75});
      if(f.destroyed&&material==='magic')sound.play('create');
      const sprite=board.querySelector(`.blocker[data-at="${f.cell}"] img`);
      if(sprite&&animOn()&&!reduced()){
        const hit=sprite.animate([{transform:'scale(1.15,.85)',filter:'brightness(1.6)'},{transform:'scale(1.05)',filter:'brightness(1)'},{transform:'scale(1)'}],{duration:220,easing:'ease-out'});
        animations.add(hit);hit.onfinish=hit.oncancel=()=>animations.delete(hit);
      }
      if(f.destroyed)ring(f.cell);
    }
    fragments(f.cell, material, f.destroyed ? 16 : 4);
    if (f.destroyed) {
      const look = obstacleLook(f.blocker, 0, f.max, true);
      if (look && particlesLeft > 0) {
        particlesLeft--;
        const rubble = at('obstacle-rubble', f.cell); rubble.append(img(look, ''));
        animate(rubble, [{ opacity: 1, transform: 'translate(-50%,-50%) scale(.9)' },
          { opacity: 0, transform: 'translate(-50%,-15%) scale(1.15)' }], 540);
      }
      dust(f.cell, material);
      if (['portal', 'seal', 'crystal'].includes(family)) ring(f.cell);
      if (['stone', 'metal', 'powder'].includes(family)) kick(.55);
    }
  }
  function effect(f) {
    if(f.type==='bossPulse'){ring(f.cell);sound.play('crack');return 400;}
    if (f.type === 'crack') { crack(f); return 560; }
    if (f.type === 'row' || f.type === 'col') {
      if (reduced()) { ring(f.from ?? (f.type === 'row' ? f.r * size + 3 : 3 * size + f.c)); return 100; }
      hero.emit(f);
      later(() => sound.play('rocket'), FX_TIME.charge);
      return FX_TIME.charge + size * FX_TIME.rocketStep;
    }
    if (f.type === 'blast') {
      if (reduced()) { ring(f.cell); return 100; }
      hero.emit(f);
      const release = f.radius >= size ? FX_TIME.novaCharge : FX_TIME.charge;
      if (f.radius >= size) sound.play('zap');
      later(() => { kick(f.radius>=size?1.35:1,true);sound.play(f.radius >= size ? 'lightBurst' : 'blast'); sound.vibrate(25); }, release);
      return release + 650;
    }
    if (f.type === 'create') {
      charge(f.cell);
      later(() => ring(f.cell), FX_TIME.charge);
      return FX_TIME.charge + 550;
    }
    if (f.type === 'zap') {
      if (reduced()) { ring(f.from); later(() => sound.play('lightBurst'), zapRelease(f)); return zapRelease(f); }
      hero.emit(f);
      sound.play('zap');
      later(() => sound.play('lightBurst'), zapRelease(f));
      return zapRelease(f) + 260;
    }
    if (f.type === 'fly') {
      if (reduced()) { later(() => { ring(f.to); sound.play('propellerStop'); }, FX_TIME.flight); return FX_TIME.flight + 100; }
      const node = at('boost-propeller', f.from);
      node.append(img('new-boosters/propeller-body.webp', 'flight-body'), img('new-boosters/propeller-rotor.webp', 'flight-rotor'));
      if (f.carry) node.append(img(`new-boosters/${f.carry === 'tnt' ? 'barrel' : f.carry === 'rocketH' ? 'rocket-h' : 'rocket-v'}.webp`, 'flight-cargo'));
      const [x, y] = point(f.from), [tx, ty] = point(f.to);
      const dx = (tx - x) * board.clientWidth / 100, dy = (ty - y) * board.clientHeight / 100;
      const frames = propellerFrames(dx, dy);
      const shadow = at('propeller-shadow', f.from);
      animate(shadow, propellerFrames(dx,dy,true), FX_TIME.flight, {easing:'linear'});
      animate(node, frames, FX_TIME.flight, { easing: 'linear' });
      const stopRotor = sound.startLoop(Symbol('rotor'), 'propellerLoop', {volume: .8}); rotorStops.add(stopRotor);
      later(() => { stopRotor(); rotorStops.delete(stopRotor); ring(f.to); fragments(f.to, 'ice', 6); kick(.45); sound.play('propellerStop'); }, FX_TIME.flight);
      return FX_TIME.flight + 400;
    }
    return 0;
  }
  async function tool(name, i) {
    beginFrame();
    if (name === 'shuffle') {
      if (!reduced()) board.animate([{ rotate: '0deg', scale: '1' }, { rotate: '-3deg', scale: '.94' }, { rotate: '3deg', scale: '.94' }, { rotate: '0deg', scale: '1' }], { duration: 480 });
      ring(27, true);
    } else {
      const node = at(`boost-tool boost-${name}`, i); node.append(img(`boosters/${name}`, ''));
      animate(node, [{ transform: 'translate(-20%,-130%) rotate(-45deg) scale(1.6)', opacity: 0 },
        { transform: 'translate(-35%,-90%) rotate(-35deg) scale(1.6)', opacity: 1, offset: .45 },
        { transform: 'translate(-50%,-50%) rotate(15deg) scale(1)', opacity: 1, offset: .7 },
        { transform: 'translate(-50%,-50%) scale(.7)', opacity: 0 }], 480);
    }
    await new Promise((resolve) => setTimeout(resolve, reduced() ? 100 : 400));
  }
  return { match:(cell,color)=>{if(animOn()&&!reduced())hero.emit({type:'match',cell,color});},effect, tool, beginFrame, dispose, pause: () => hero.pause(), resume: () => hero.resume() };
}
