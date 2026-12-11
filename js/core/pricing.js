// باقات الجواهر (العملة المدفوعة) — حساب نقي بلا DOM.
// السعر الأساسي: 100 جوهرة = 0.99$. كل باقة تالية أرخص بـ10% لكل جوهرة عن سابقتها.
export const BASE = { gems: 100, usd: 0.99 };
export const DISCOUNT_STEP = 0.1;

const SIZES = [100, 250, 500, 1000, 2500, 5000];

const cents = (n) => Math.round(n * 100) / 100;

/** الباقة i: الحجم × سعر الجوهرة الأساسي × 0.9^i */
export function buildPacks(sizes = SIZES) {
  const perGem = BASE.usd / BASE.gems;
  return sizes.map((gems, i) => {
    const raw = gems * perGem * (1 - DISCOUNT_STEP) ** i;
    return {
      id: `gems-${gems}`,
      gems,
      usd: cents(raw),
      discount: Math.round((1 - (1 - DISCOUNT_STEP) ** i) * 100 + 1e-9), // نسبة الخصم التراكمية
      perGem: cents(raw / gems * 100) / 100,
      base: cents(gems * perGem),
    };
  });
}

export const PACKS = buildPacks();
export const packById = (id) => PACKS.find((p) => p.id === id) || null;

export const usd = (n) => `$${n.toFixed(2)}`;

/** ملخّص يعرضه المتجر تحت كل باقة */
export const packNotes = (p) => [p.discount ? `خصم ${p.discount}%` : 'السعر الأساسي', `${usd(p.perGem)} / جوهرة`];
