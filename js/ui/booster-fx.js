import { el, img } from './dom.js';
import { sound } from './sound.js';
import { FX_TIME } from './fx-timeline.js';
import { obstacleLook, obstacleFamily } from './obstacle-art.js';

export const BURST_ASSETS = ['explosion', 'ice_burst'].flatMap((kind) =>
  [0, 1, 2].map((i) => `assets/relics/fx/${kind}_${i}.${kind === 'explosion' ? 'webp' : 'png'}`));

export function boosterFX(layer, board, size = 8) {
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const point = (i) => [((i % size) + .5) * 100 / size, (Math.floor(i / size) + .5) * 100 / size];
  let particlesLeft = 60, burstsLeft = 2, lastShake = -Infinity, disposed = false;
  const timers = new Set(), animations = new Set();
  function beginFrame() { particlesLeft = 60; burstsLeft = 2; }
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
  function kick(strength = 1) {
    if (reduced() || performance.now() - lastShake < 180) return;
    lastShake = performance.now();
    board.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${4 * strength}px,${-3 * strength}px)` },
      { transform: `translate(${-3 * strength}px,${2 * strength}px)` }, { transform: 'translate(0,0)' }], { duration: 200 });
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
  function spriteBurst(i, kind = 'explosion', radius = 1) {
    if (burstsLeft-- <= 0) return;
    BURST_ASSETS.filter((url) => url.includes(`/${kind}_`)).slice(0, reduced() ? 1 : 3).forEach((src, index) => {
      const node = at(`boost-sprite boost-sprite-${kind}`, i);
      node.style.width = `${Math.min(85, 24 + radius * 14)}%`;
      node.append(el('img', { src, alt: '', draggable: 'false' }));
      animate(node, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.5)' },
        { opacity: .9, transform: 'translate(-50%,-50%) scale(.9)', offset: .3 },
        { opacity: 0, transform: 'translate(-50%,-50%) scale(1.25)' }], 520,
      { delay: index * 80, fill: 'backwards' });
    });
  }
  function dust(i, material) {
    if (particlesLeft <= 0 || reduced()) return;
    particlesLeft--;
    animate(at(`impact-dust dust-${material}`, i), [{ opacity: .65, transform: 'translate(-50%,-50%) scale(.3)' },
      { opacity: 0, transform: 'translate(-50%,-70%) scale(2.3)' }], 650);
  }
  function crack(f) {
    const family = obstacleFamily(f.blocker) || 'ice';
    const material = family === 'crate' ? 'wood' : ['stone', 'metal', 'chain'].includes(family) ? family : family === 'candle' ? 'wax' : 'ice';
    fragments(f.cell, material, f.destroyed ? 9 : 3);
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
  function beam(from, to) {
    const [x, y] = point(from), [tx, ty] = point(to);
    const node = at('boost-beam', from);
    node.style.width = `${Math.hypot(tx - x, ty - y)}%`; node.style.rotate = `${Math.atan2(ty - y, tx - x)}rad`;
    animate(node, [{ opacity: 0, scale: '.05 1' }, { opacity: 1, scale: '1 1', offset: .5 }, { opacity: 0, scale: '1 .2' }], 360);
  }
  function effect(f) {
    if (f.type === 'crack') { crack(f); return 560; }
    if (f.type === 'row' || f.type === 'col') {
      const horizontal = f.type === 'row';
      const origin = f.from ?? (horizontal ? f.r * size + 3 : 3 * size + f.c);
      charge(origin);
      later(() => { sound.play('rocket'); kick(.4); }, FX_TIME.charge);
      for (const direction of [-1, 1]) {
        const rocket = at('boost-rocket', origin);
        rocket.append(el('i', { class: 'rocket-plume' }), img('match3_gems/rocket', ''));
        const axis = horizontal ? origin % size : Math.floor(origin / size);
        const cells = direction < 0 ? axis + .5 : size - axis - .5;
        const end = direction * cells * board.clientWidth / size;
        // الأصل الفني يشير إلى أعلى اليمين؛ لا نعامله كصورة عمودية.
        const rotation = horizontal ? (direction > 0 ? 45 : -135) : (direction > 0 ? 135 : -45);
        later(() => animate(rocket, [
          { transform: `translate(-50%,-50%) rotate(${rotation}deg) scale(1.15)`, opacity: 1 },
          { transform: `translate(calc(-50% + ${horizontal ? end : 0}px),calc(-50% + ${horizontal ? 0 : end}px)) rotate(${rotation}deg) scale(1.15)`, opacity: 1 },
        ], cells * FX_TIME.rocketStep, { easing: 'linear' }), FX_TIME.charge);
        for (let step = 0; step <= Math.ceil(cells); step++) {
          const target = horizontal ? origin + step * direction : origin + step * size * direction;
          if (target < 0 || target >= size * size || (horizontal && Math.floor(target / size) !== f.r)) continue;
          later(() => animate(at('boost-afterglow', target), [{ transform: 'translate(-50%,-50%) scale(1)', opacity: .85 },
            { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }], 330), FX_TIME.charge + step * FX_TIME.rocketStep);
        }
      }
      return FX_TIME.charge + size * FX_TIME.rocketStep;
    }
    if (f.type === 'blast' || f.type === 'create') {
      charge(f.cell);
      if (f.type === 'blast' && f.radius === 2) {
        const prime = at('boost-tnt-prime', f.cell); prime.append(img('boosters/tnt', ''));
        animate(prime, [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
          { transform: 'translate(-50%,-50%) scale(1.18,.85) rotate(-5deg)', opacity: 1, offset: .6 },
          { transform: 'translate(-50%,-50%) scale(.75,1.1) rotate(4deg)', opacity: 0 }], FX_TIME.charge);
      }
      later(() => {
        ring(f.cell, f.type === 'blast');
        if (f.type === 'blast') {
          spriteBurst(f.cell, 'explosion', f.radius); fragments(f.cell, 'gold', 12);
          dust(f.cell, 'stone'); kick(1); sound.play('blast'); sound.vibrate(35);
        }
      }, FX_TIME.charge);
      return FX_TIME.charge + 680;
    }
    if (f.type === 'zap') {
      const orb = at('boost-orb', f.from); orb.append(img('specials/light.svg', ''));
      animate(orb, [{ transform: 'translate(-50%,-50%) scale(.8)', opacity: 1 },
        { transform: 'translate(-50%,-50%) scale(1.4) rotate(40deg)', opacity: 1, offset: .5 },
        { transform: 'translate(-50%,-50%) scale(.5) rotate(90deg)', opacity: 0 }], 700);
      later(() => {
        ring(f.from); sound.play('zap');
        f.to.filter((_, i) => i % Math.max(1, Math.ceil(f.to.length / 12)) === 0).forEach((i) => beam(f.from, i));
      }, FX_TIME.charge);
      f.to.slice(0, 24).forEach((cell) => {
        const distance = Math.hypot(cell % size - f.from % size, Math.floor(cell / size) - Math.floor(f.from / size));
        later(() => animate(at('zap-target', cell), [
          { opacity: 0, transform: 'translate(-50%,-50%) scale(.65)' },
          { opacity: .85, transform: 'translate(-50%,-50%) scale(1.1)', offset: .5 },
          { opacity: 0, transform: 'translate(-50%,-50%) scale(.3)' },
        ], 240), FX_TIME.zap + distance * 12 - 120);
      });
      return 740;
    }
    if (f.type === 'fly') {
      const node = at('boost-propeller', f.from);
      node.append(img('boosters/propeller', ''), el('i', { class: 'rotor-hub' }));
      const [x, y] = point(f.from), [tx, ty] = point(f.to);
      const dx = (tx - x) * board.clientWidth / 100, dy = (ty - y) * board.clientHeight / 100;
      const frames = [{ transform: 'translate(-50%,-50%) scale(.7)', opacity: 1, offset: 0 },
        { transform: 'translate(-50%,-80%) scale(1.25)', opacity: 1, offset: .2 }];
      for (let k = 1; k <= 5; k++) {
        const t = k / 5;
        frames.push({ transform: `translate(calc(-50% + ${dx * t}px),calc(-50% + ${dy * t - Math.sin(t * Math.PI) * 45}px)) scale(${1.25 - t * .25})`, opacity: 1, offset: .2 + t * .72 });
      }
      frames.push({ transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.8)`, opacity: 1, offset: 1 });
      const shadow = at('propeller-shadow', f.from);
      animate(shadow, [{ transform: 'translate(-50%,50%) scale(1)', opacity: .25 },
        { transform: `translate(calc(-50% + ${dx * .5}px),calc(50% + ${dy * .5}px)) scale(.6)`, opacity: .15, offset: .55 },
        { transform: `translate(calc(-50% + ${dx}px),calc(50% + ${dy}px)) scale(1)`, opacity: .3 },
      ], FX_TIME.flight, { easing: 'linear' });
      animate(node, frames, FX_TIME.flight, { easing: 'linear' });
      sound.play('rocket');
      later(() => { ring(f.to); fragments(f.to, 'ice', 6); kick(.45); sound.play('crack'); }, FX_TIME.flight);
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
  return { effect, tool, beginFrame, dispose };
}
