import { el, img } from './dom.js';

// كل المؤثرات داخل اللوحة، دون صور إضافية أو تعديل نتائج المحرك.
export function boosterFX(layer, board, size = 8) {
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const point = (i) => [((i % size) + .5) * 100 / size, (Math.floor(i / size) + .5) * 100 / size];
  function animate(node, frames, ms = 500, options = {}) {
    // حد أقصى لعناصر المؤثرات عند سلاسل الدمج الكبيرة.
    if (layer.childElementCount >= 100) layer.firstElementChild.remove();
    layer.append(node);
    const animation = node.animate(reduced() ? [{ opacity: .6 }, { opacity: 0 }] : frames,
      { duration: reduced() ? 100 : ms, easing: 'ease-out', ...options });
    animation.onfinish = animation.oncancel = () => node.remove();
    return animation;
  }
  const at = (cls, i) => {
    const [x, y] = point(i);
    return el('div', { class: `boost-fx ${cls}`, style: `left:${x}%;top:${y}%` });
  };
  function ring(i, large = false) {
    animate(at('boost-ring', i), [
      { transform: 'translate(-50%,-50%) scale(.1)', opacity: 1 },
      { transform: `translate(-50%,-50%) scale(${large ? 6 : 2.5})`, opacity: 0 },
    ], 560);
  }
  function sparks(i) {
    if (reduced()) return;
    for (let k = 0; k < 8; k++) {
      const angle = k * Math.PI / 4;
      animate(at('boost-spark', i), [
        { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(angle) * 60}px),calc(-50% + ${Math.sin(angle) * 60}px)) rotate(160deg) scale(0)`, opacity: 0 },
      ], 480);
    }
  }
  function beam(from, to) {
    const [x, y] = point(from), [tx, ty] = point(to);
    const dx = tx - x, dy = ty - y;
    const node = at('boost-beam', from);
    node.style.width = `${Math.hypot(dx, dy)}%`;
    node.style.rotate = `${Math.atan2(dy, dx)}rad`;
    animate(node, [{ opacity: 0, scale: '.1 1' }, { opacity: 1, scale: '1 1', offset: .25 }, { opacity: 0, scale: '1 .2' }], 430);
  }
  const later = (fn, ms) => setTimeout(() => { if (board.isConnected) fn(); }, reduced() ? ms * .12 : ms);
  function charge(i) {
    const halo = at('boost-charge', i);
    animate(halo, [
      { transform: 'translate(-50%,-50%) scale(2)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(.45)', opacity: 1 },
    ], 130);
  }
  function kick(strength = 1) {
    if (reduced()) return;
    board.animate([{ transform: 'translate(0,0)' },
      { transform: `translate(${4 * strength}px,${-3 * strength}px)` },
      { transform: `translate(${-3 * strength}px,${2 * strength}px)` },
      { transform: 'translate(1px,-1px)' }, { transform: 'translate(0,0)' },
    ], { duration: 210 });
  }
  function debris(i) {
    if (reduced()) return;
    for (let k = 0; k < 14; k++) {
      const angle = k * Math.PI * 2 / 14;
      const length = 25 + Math.random() * 65;
      const node = at(`boost-debris debris-${k % 3}`, i);
      animate(node, [
        { transform: 'translate(-50%,-50%) rotate(0deg) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(angle) * length}px),calc(-50% + ${Math.sin(angle) * length - 20}px)) rotate(130deg) scale(.8)`, opacity: 1, offset: .55 },
        { transform: `translate(calc(-50% + ${Math.cos(angle) * length * 1.3}px),calc(-50% + ${Math.sin(angle) * length + 45}px)) rotate(260deg) scale(.1)`, opacity: 0 },
      ], 580);
    }
  }
  function effect(f) {
    if (f.type === 'row' || f.type === 'col') {
      const horizontal = f.type === 'row';
      const origin = f.from ?? (horizontal ? f.r * size + 3 : 3 * size + f.c);
      charge(origin);
      later(() => { sparks(origin); kick(.5); }, 130);
      for (const direction of [-1, 1]) {
        const rocket = at('boost-rocket', origin);
        rocket.append(img('match3_gems/rocket', ''));
        const axis = horizontal ? origin % size : Math.floor(origin / size);
        const cells = direction < 0 ? axis + .5 : size - axis - .5;
        const end = direction * cells * board.clientWidth / size;
        const rotation = horizontal ? (direction > 0 ? 90 : -90) : (direction > 0 ? 180 : 0);
        later(() => {
          animate(rocket, [
            { transform: `translate(-50%,-50%) rotate(${rotation}deg) scale(1.25)`, opacity: 1 },
            { transform: `translate(calc(-50% + ${horizontal ? end : 0}px),calc(-50% + ${horizontal ? 0 : end}px)) rotate(${rotation}deg) scale(1.25)`, opacity: 1 },
          ], cells * 46, { easing: 'linear' });
        }, 130);
        for (let step = 0; step <= Math.ceil(cells); step++) {
          const target = horizontal ? origin + step * direction : origin + step * size * direction;
          if (target < 0 || target >= size * size || (horizontal && Math.floor(target / size) !== f.r)) continue;
          later(() => {
            const trail = at('boost-afterglow', target);
            animate(trail, [{ transform: 'translate(-50%,-50%) scale(1.3)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(.5)', opacity: 0 }], 250);
          }, 130 + step * 46);
        }
      }
      return 480;
    }
    if (f.type === 'blast' || f.type === 'create') {
      charge(f.cell);
      later(() => { ring(f.cell, f.type === 'blast'); sparks(f.cell); if (f.type === 'blast') { debris(f.cell); kick(1.2); } }, 130);
      if (f.type === 'blast') {
        later(() => animate(at('boost-fireball', f.cell), [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: `translate(-50%,-50%) scale(${Math.min(9, 2 + f.radius)})`, opacity: 0 }], 520), 130);
      }
      return 560;
    }
    if (f.type === 'zap') {
      charge(f.from);
      later(() => ring(f.from), 130);
      // حد الأشعة يحافظ على الأداء في دمج كرتي الضوء.
      f.to.filter((_, i) => i % Math.max(1, Math.ceil(f.to.length / 20)) === 0).forEach((i) => later(() => beam(f.from, i), 130));
      return 460;
    }
    if (f.type === 'fly') {
      const node = at('boost-propeller', f.from);
      node.append(img('boosters/propeller', ''));
      const [x, y] = point(f.from), [tx, ty] = point(f.to);
      const dx = (tx - x) * board.clientWidth / 100, dy = (ty - y) * board.clientHeight / 100;
      animate(node, [
        { transform: 'translate(-50%,-50%) scale(.7)', opacity: 1 },
        { transform: 'translate(-50%,-70%) scale(1.25)', offset: .2 },
        { transform: `translate(calc(-50% + ${dx * .45}px),calc(-50% + ${dy * .45 - 35}px)) scale(1.5)`, offset: .45 },
        { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.4)`, opacity: 0 },
      ], 660);
      later(() => { ring(f.to); sparks(f.to); debris(f.to); kick(.6); }, 660);
      return 820;
    }
    return 0;
  }
  async function tool(name, i) {
    if (name === 'shuffle') {
      if (!reduced()) board.animate([{ rotate: '0deg', scale: '1' }, { rotate: '-3deg', scale: '.94' }, { rotate: '3deg', scale: '.94' }, { rotate: '0deg', scale: '1' }], { duration: 480 });
      ring(27, true);
    } else {
      const node = at(`boost-tool boost-${name}`, i);
      node.append(img(`boosters/${name}`, ''));
      animate(node, [
        { transform: 'translate(-20%,-130%) rotate(-45deg) scale(1.6)', opacity: 0 },
        { transform: 'translate(-35%,-90%) rotate(-35deg) scale(1.6)', opacity: 1, offset: .45 },
        { transform: 'translate(-50%,-50%) rotate(15deg) scale(1)', opacity: 1, offset: .7 },
        { transform: 'translate(-50%,-50%) scale(.7)', opacity: 0 },
      ], 480);
    }
    await new Promise((resolve) => setTimeout(resolve, reduced() ? 100 : 400));
  }
  return { effect, tool };
}
