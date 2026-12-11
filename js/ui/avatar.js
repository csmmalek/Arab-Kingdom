// عرض صورة اللاعب داخل الإطار المختار (إطار متحرك بأسلوب الجليد الملكي)
import { el, img } from './dom.js';
import { FRAME_MAP } from '../config/frames.js';

export function avatar(player, cls = '') {
  const frame = FRAME_MAP[player?.frame];
  const wrap = el('div', {
    class: `avatar-wrap ${cls} ${frame ? `has-frame anim-${frame.anim}` : ''}`,
    title: player?.name || '',
  },
    img(`hud_elements/avatar${player?.avatar ?? 3}`, 'avatar-img', player?.name || ''),
    frame ? img(`frames/${frame.id}`, `avatar-frame${frame.holo ? ' holo' : ''}`, '') : null);
  return wrap;
}
