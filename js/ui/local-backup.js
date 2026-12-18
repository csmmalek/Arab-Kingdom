import { cloudProfile } from '../core/cloud-profile.js';
import { me, db, save } from './store.js';
import { el, btn, modal, toast } from './dom.js';
export function openLocalBackup(onChange) {
  const en = db.settings.lang === 'en';
  const tr = (ar, english) => en ? english : ar;
  const input = el('input', { type: 'file', accept: '.json,application/json', class: 'field', 'aria-label': tr('اختر ملف الحفظ', 'Choose backup file') });
  input.addEventListener('change', async () => {
    const file = input.files[0]; if (!file) return;
    try {
      if (file.size > 100000) throw new Error('TOO_LARGE');
      const data = JSON.parse(await file.text());
      if (data.format !== 'arab-kingdom-profile' || data.version !== 1) throw new Error('INVALID');
      const profile = cloudProfile(data.profile);
      const confirm = modal(tr('استبدال التقدم المحلي؟', 'Replace local progress?'), [
        el('p', {}, `${profile.name} · ${tr('المرحلة', 'Level')} ${profile.level}`),
        el('p', {}, tr('سيستبدل تقدمك الحالي وتُلغى الجولة المحفوظة. صدّر نسختك الحالية أولًا.', 'This replaces your progress and discards the saved round. Export your current backup first.')),
        btn(tr('استبدال', 'Replace'), () => {
          Object.assign(me(), profile); delete db.activeRound; save(); confirm.close(); dialog.close(); onChange();
        }, 'gold')]);
    } catch { toast(tr('ملف غير صالح أو غير متوافق', 'Invalid or incompatible backup file')); }
    input.value = '';
  });
  const dialog = modal(tr('نسخة احتياطية على جهازك', 'Local backup file'), [
    el('p', {}, tr('ملف يدوي للتقدم، وليس حسابًا أونلاين ولا إثباتًا للمشتريات. لا تشاركه إلا مع من تثق به.', 'Manual progress backup, not an online account or proof of purchase. Share only with people you trust.')),
    btn(tr('تصدير نسخة', 'Export backup'), () => {
      const blob = new Blob([JSON.stringify({ format: 'arab-kingdom-profile', version: 1, at: new Date().toISOString(), profile: cloudProfile(me()) })], { type: 'application/json' });
      const url = URL.createObjectURL(blob), link = el('a', { href: url, download: 'arab-kingdom-backup.json' });
      link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'gold'), input,
  ]);
}
