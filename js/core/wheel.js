// عجلة الحظ — منطق نقي بلا DOM (اختيار الجائزة وحساب زاوية الدوران)
export const SEGMENTS = 8;

// prizes: النوع/القيمة/الوزن. coins وgems وbooster وlives وchest
export const PRIZES = [
  { id: 'coins150', type: 'coins', amount: 150, label: '150',   sub: 'coin',   weight: 22 },
  { id: 'gems5',    type: 'gems',  amount: 5,   label: '5',     sub: 'gem',    weight: 18 },
  { id: 'coins250', type: 'coins', amount: 250, label: '250',   sub: 'coin',   weight: 20 },
  { id: 'hammer',   type: 'booster', booster: 'hammer', label: '1', sub: 'hammer', weight: 8 },
  { id: 'coins500', type: 'coins', amount: 500, label: '500',   sub: 'coin',   weight: 14 },
  { id: 'gems15',   type: 'gems',  amount: 15,  label: '15',    sub: 'gem',    weight: 10 },
  { id: 'lives',    type: 'lives', amount: 3,   label: '3',     sub: 'heart',  weight: 6 },
  { id: 'royal',    type: 'gems',  amount: 50,  label: '50',    sub: 'gem',    weight: 2, jackpot: true },
];

export const totalWeight = (prizes = PRIZES) => prizes.reduce((s, p) => s + p.weight, 0);

/** اختيار جائزة موزونة. rand في [0,1) */
export function pickPrize(rand, prizes = PRIZES) {
  let r = rand * totalWeight(prizes);
  for (const p of prizes) { r -= p.weight; if (r < 0) return p; }
  return prizes[prizes.length - 1];
}

/** الزاوية النهائية (بالدرجات) لكي يستقر القطاع i تحت المؤشر العلوي */
export function targetRotation(index, turns = 6, jitter = 0, segments = SEGMENTS) {
  const step = 360 / segments;
  const center = index * step + step / 2;
  return 360 * turns + (360 - center) + jitter;
}

/** هل يعطي هذا الموضع النهائي القطاع الصحيح؟ (للاختبار) */
export function landedIndex(rotation, segments = SEGMENTS) {
  const step = 360 / segments;
  const a = ((rotation % 360) + 360) % 360;
  return Math.floor(((360 - a) % 360) / step);
}

/** تبديل قيمة الجائزة على لاعب — دالة نقيّة تعيد التغييرات */
export function applyPrize(prize, player, maxLives = 5) {
  const out = { coins: 0, gems: 0, booster: null, lives: 0, note: '' };
  if (prize.type === 'coins') out.coins = prize.amount;
  else if (prize.type === 'gems') out.gems = prize.amount;
  else if (prize.type === 'booster') out.booster = prize.booster;
  else if (prize.type === 'lives') out.lives = Math.min(prize.amount, Math.max(0, maxLives - player.lives));
  if (prize.type === 'lives' && out.lives === 0) out.coins = 120; // قلوب ممتلئة → تعويض
  return out;
}

export const FREE_MS = 4 * 3600e3; // لفّة مجانية كل 4 ساعات
export const EXTRA_COST = 15;      // لفّة إضافية بالجواهر
