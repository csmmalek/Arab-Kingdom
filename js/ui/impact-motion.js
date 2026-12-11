// حركة القطعة عند الإصابة، مستقلة عن DOM لتسهيل اختبار التوقيت والاتجاه.
export function removalFrames(effect, cell, size = 8) {
  if (!effect) return [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.12)', opacity: 0 }];
  const origin = effect.from ?? effect.cell;
  let dx = 0, dy = 0;
  if (effect.type === 'row') dx = Math.sign(cell % size - (origin === undefined ? Math.floor((size - 1) / 2) : origin % size)) * 24;
  else if (effect.type === 'col') dy = Math.sign(Math.floor(cell / size) - (origin === undefined ? Math.floor((size - 1) / 2) : Math.floor(origin / size))) * 24;
  else if (effect.type === 'blast') {
    const x = cell % size - effect.cell % size, y = Math.floor(cell / size) - Math.floor(effect.cell / size);
    const length = Math.hypot(x, y) || 1;
    dx = x / length * 20; dy = y / length * 20;
  }
  if (effect.type === 'zap') return [
    { transform: 'scale(1)', opacity: 1 },
    { transform: 'scale(1.2)', opacity: .85, offset: .25 },
    { transform: 'scale(.05) rotate(45deg)', opacity: 0 },
  ];
  return [
    { transform: 'translate(0,0) scale(1.04)', opacity: 1 },
    { transform: `translate(${dx * .35}px,${dy * .35}px) scale(1.08,.85)`, opacity: .9, offset: .3 },
    { transform: `translate(${dx}px,${dy}px) rotate(${dx < 0 ? -20 : 20}deg) scale(.12)`, opacity: 0 },
  ];
}
