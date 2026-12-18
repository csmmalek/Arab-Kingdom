// Pure validation & formatting helpers mirrored verbatim from firebase-blueprint.json

export function isValidId(id) {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function sanitizeName(raw, fallback = 'Player') {
  return String(raw || '').trim().slice(0, 24) || fallback;
}

export function normalizePhone(raw) {
  const cleaned = String(raw || '').replace(/[\s()-]/g, '').trim();
  return /^\+?[0-9]{7,18}$/.test(cleaned) ? cleaned : null;
}

export function validateChatText(raw) {
  return String(raw || '').trim().slice(0, 240);
}

export function validateReportReason(raw) {
  const clean = String(raw || '').trim().slice(0, 500);
  return clean.length >= 3 ? clean : null;
}

export function dmThreadId(uidA, uidB) {
  return [String(uidA), String(uidB)].sort().join('_');
}

export function newRequestId(prefix = 'req') {
  const rand = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.slice(0, 80);
}

export function buildWhatsAppUrl(supportPhone, { orderId, packId, gems, usd, phone, playerName }) {
  const cleanSupport = String(supportPhone || '').replace(/[^\d]/g, '');
  const lines = [
    `طلب شحن جواهر — Arab-Kingdom`,
    `رقم الطلب: #${orderId}`,
    `اللاعب: ${playerName || 'Player'}`,
    `الباقة: ${packId} (${gems} جوهرة - $${Number(usd || 0).toFixed(2)})`,
    `رقم الهاتف: ${phone}`,
  ];
  const text = encodeURIComponent(lines.join('\n'));
  return cleanSupport ? `https://wa.me/${cleanSupport}?text=${text}` : `https://wa.me/?text=${text}`;
}
