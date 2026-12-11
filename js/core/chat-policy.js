// قيود محلية للواجهة؛ يجب إعادة فرضها على الخادم عند تفعيل الشبكة.
export function chatMessage(text, now, lastSent = 0) {
  if (typeof text !== 'string' || !Number.isFinite(now) || now < 0) return { error: 'invalid' };
  const clean = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();
  if (!clean || clean.length > 240) return { error: 'length' };
  if (lastSent > 0 && now - lastSent < 2000) return { error: 'rate' };
  return { text: clean };
}
