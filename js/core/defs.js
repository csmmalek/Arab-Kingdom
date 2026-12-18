import {ROYAL_OBSTACLES} from './royal-obstacles.js';
// تعريف القطع والعوائق
export const COLORS = ['lion', 'hexagon', 'diamond', 'pearl', 'crown'];
export const SPECIALS = ['rocketH', 'rocketV', 'propeller', 'tnt', 'light'];

// kind: solid = يشغل الخلية | over = طبقة فوق القطعة
// dmg: adj = يتأثر بالمطابقة المجاورة | blast = بالقطع الخاصة والمعززات فقط
export const BLOCKERS = {
  ice1:     { kind: 'over',  hp: 1, dmg: 'adj',   from: 1,   ar: 'جليد', en: 'Ice' },
  ice2:     { kind: 'over',  hp: 2, dmg: 'adj',   from: 6,   ar: 'جليد سميك', en: 'Thick Ice' },
  crate:    { kind: 'solid', hp: 1, dmg: 'adj',   from: 11,  ar: 'صندوق متجمد', en: 'Frozen Crate' },
  snow:     { kind: 'solid', hp: 1, dmg: 'adj',   from: 16,  ar: 'كومة ثلج', en: 'Snow Pile' },
  chain:    { kind: 'over',  hp: 1, dmg: 'match', from: 21,  ar: 'سلاسل جليدية', en: 'Ice Chain' },
  armored:  { kind: 'over',  hp: 3, dmg: 'adj',   from: 26,  ar: 'جليد ملكي مدرّع', en: 'Royal Armored Ice' },
  crystal:  { kind: 'solid', hp: 2, dmg: 'blast', from: 41,  ar: 'كريستال مغلق', en: 'Sealed Crystal' },
  safe:     { kind: 'solid', hp: 3, dmg: 'blast', from: 56,  ar: 'خزنة صقيع', en: 'Frost Safe' },
  gate:     { kind: 'over',  hp: 2, dmg: 'blast', from: 71,  ar: 'بوابة الصقيع', en: 'Frost Gate' },
  glaze:    { kind: 'solid', hp: 1, dmg: 'adj',   from: 86,  ar: 'صقيع متمدد', en: 'Spreading Glaze' },
  tray:     { kind: 'over',  hp: 3, dmg: 'adj',   from: 96,  ar: 'صينية الجليد', en: 'Ice Tray' },
  shield:   { kind: 'solid', hp: 4, dmg: 'adj',   from: 121, ar: 'درع ملكي', en: 'Royal Shield' },
  giant:    { kind: 'solid', hp: 8, dmg: 'adj',   from: 136, ar: 'صخرة جليدية 2×2', en: 'Glacier Block' },
  trap:     { kind: 'solid', hp: 3, dmg: 'adj',   from: 156, ar: 'فخ متجدد', en: 'Regen Trap' },
  node:     { kind: 'solid', hp: 2, dmg: 'adj',   from: 171, ar: 'عقدة العاصفة', en: 'Blizzard Node' },
  royallock:{ kind: 'solid', hp: 1, dmg: 'key',   from: 191, ar: 'قفل ملكي', en: 'Royal Lock' },
  stone:    { kind: 'solid', hp: 2, dmg: 'adj', from: 201, ar: 'حجر متشقق', en: 'Stone' },
  candle:   { kind: 'solid', hp: 3, dmg: 'adj', from: 211, ar: 'شمعة ملكية', en: 'Royal Candle' },
  powder:   { kind: 'solid', hp: 2, dmg: 'adj', from: 221, ar: 'قنبلة بارود', en: 'Powder Bomb' },
  portal:   { kind: 'solid', hp: 2, dmg: 'blast', from: 231, ar: 'بوابة طاقة مغلقة', en: 'Sealed Portal' },
  seal:     { kind: 'solid', hp: 2, dmg: 'blast', from: 241, ar: 'كرة بلورية مسلسلة', en: 'Chained Orb' },
};

for(const [type,def] of Object.entries(ROYAL_OBSTACLES)) BLOCKERS[type]={...def,hp:def.stages-1,dmg:def.dmg||'adj',from:501,royal:true};
