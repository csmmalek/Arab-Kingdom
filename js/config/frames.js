// كتالوج إطارات الصورة — تُشترى بالجواهر (العملة المدفوعة) وتُجهَّز على الحساب.
// anim: نوع الحركة في CSS (pulse = نبض ضوء، turn = دوران هادئ، shimmer = لمعة زجاجية)
export const FRAMES = [
  { id: 'gold_crown',     ar: 'التاج الذهبي',   en: 'Golden Crown',    gems: 120, anim: 'pulse',   holo: true },
  { id: 'amethyst',       ar: 'جمشت ملكي',      en: 'Royal Amethyst',  gems: 150, anim: 'shimmer', holo: true },
  { id: 'frost_crystal',  ar: 'كريستال الصقيع', en: 'Frost Crystal',   gems: 180, anim: 'turn',    holo: true },
  { id: 'dragon_ember',   ar: 'جمرة التنين',    en: 'Dragon Ember',    gems: 220, anim: 'pulse' },
  { id: 'spring_blossom', ar: 'زهرة الربيع',    en: 'Spring Blossom',  gems: 160, anim: 'shimmer' },
  { id: 'moon_dream',     ar: 'حلم القمر',      en: 'Moonlit Dream',   gems: 260, anim: 'shimmer', holo: true },
  { id: 'celestial_wings',ar: 'أجنحة سماوية',   en: 'Celestial Wings', gems: 320, anim: 'pulse',   holo: true },
  { id: 'neon_pulse',     ar: 'نبض النيون',     en: 'Neon Pulse',      gems: 240, anim: 'turn' },
  { id: 'sapphire_storm', ar: 'عاصفة الياقوت',  en: 'Sapphire Storm',  gems: 300, anim: 'turn',    holo: true },
  { id: 'royal_amethyst', ar: 'جمشت التاج',     en: 'Royal Amethyst',  gems: 400, anim: 'shimmer', holo: true },
];

export const FRAME_MAP = Object.fromEntries(FRAMES.map((f) => [f.id, f]));
export const frameArt = (id) => `assets/frames/${id}.webp`;
export const frameName = (id, lang = 'ar') => (FRAME_MAP[id] ? FRAME_MAP[id][lang === 'en' ? 'en' : 'ar'] : '');
