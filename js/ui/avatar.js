// عرض صورة اللاعب داخل الإطار المختار (إطار متحرك بأسلوب الجليد الملكي)
import { el, img } from './dom.js';
import { FRAME_MAP } from '../config/frames.js';

export function avatar(player, cls = '') {
  const frame = FRAME_MAP[player?.frame];
  const wrap = el('div', {
    class: `avatar-wrap ${cls} ${frame ? `has-frame anim-${frame.anim}` : ''} ${player?.cosmetic?'earned-cosmetic '+(player.cosmetic==='season_royal'?'season-royal':'album-crown'):''}`,
    title: player?.name || '',
  },
    img(`hud_elements/avatar${player?.avatar ?? 3}`, 'avatar-img', player?.name || ''),
    player?.cosmetic?el('span',{class:'earned-cosmetic-badge','aria-label':player.cosmetic==='season_royal'?'Season royal':'Album crown'},player.cosmetic==='season_royal'?'👑':'💠'):null,
    frame ? img(`frames/${frame.id}`, `avatar-frame${frame.holo ? ' holo' : ''}`, '') : null);
  return wrap;
}
