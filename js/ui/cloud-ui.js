import { el, btn, modal, toast } from './dom.js';
import { db, me, save } from './store.js';
import { cloudProfile } from '../core/cloud-profile.js';
import { cloudReady, cloudUser, cloudSignIn, cloudSignOut, cloudSaveRequest, cloudVerifyEmail, cloudResetPassword, cloudRefreshIdentity } from './cloud-client.js';

const tr = (ar, en) => db.settings.lang === 'en' ? en : ar;
function message(error) {
  const code = error.message || '';
  if (code === 'CONFLICT') return tr('تغيرت النسخة السحابية. حدّث حالتها قبل المحاولة.', 'Cloud save changed. Refresh its status first.');
  if (['EMAIL_NOT_VERIFIED', 'UNAUTHENTICATED'].includes(code)) return tr('سجّل الدخول وأكّد بريدك، ثم اضغط تحديث الحالة.', 'Sign in, verify your email, then refresh status.');
  if (code.startsWith('EMAIL_EXISTS')) return tr('البريد مستخدم بالفعل.', 'Email already registered.');
  if (code.startsWith('WEAK_PASSWORD')) return tr('اختر كلمة مرور أقوى من ستة أحرف على الأقل.', 'Choose a stronger password of at least six characters.');
  if (code === 'NOT_CONFIGURED') return tr('الربط لم يُفعّل بعد.', 'Cloud integration is not configured yet.');
  return tr('تعذرت العملية. تحقق من الاتصال وبيانات الدخول وحاول مجددًا.', 'Operation failed. Check your connection and credentials, then retry.');
}
export function openCloud(onChange = () => {}) {
  const title = tr('الحساب والحفظ السحابي', 'Cloud account & backup');
  if (!cloudReady()) return modal(title, [
    el('p', {}, tr('تم تجهيز الربط لكنه غير مفعّل. يلزم إعداد مشروع Firebase ونشر Worker الخاص بهذه اللعبة.', 'Integration is prepared but disabled. Configure Firebase and deploy this game’s Worker first.')),
    el('p', { class: 'note' }, tr('حفظك المحلي مستمر ولن يتم رفعه تلقائيًا.', 'Local saving continues. Nothing is uploaded automatically.')),
  ]);
  const user = cloudUser();
  if (!user) {
    const email = el('input', { class: 'field', type: 'email', autocomplete: 'email', placeholder: tr('البريد الإلكتروني', 'Email'), 'aria-label': tr('البريد الإلكتروني', 'Email'), dir: 'ltr' });
    const password = el('input', { class: 'field', type: 'password', autocomplete: 'current-password', placeholder: tr('كلمة المرور', 'Password'), 'aria-label': tr('كلمة المرور', 'Password'), dir: 'ltr' });
    let busy = false;
    const auth = async (create) => {
      if (busy) return;
      if (!email.checkValidity() || !email.value || password.value.length < 6) return toast(tr('تحقق من البريد وكلمة المرور (6 أحرف على الأقل).', 'Check your email and password (at least 6 characters).'));
      busy = true; controls.forEach((b) => b.disabled = true);
      try {
        await cloudSignIn(email.value, password.value, create);
        password.value = ''; dialog.close(); openCloud(onChange);
      } catch (error) { toast(message(error)); }
      finally { busy = false; controls.forEach((b) => b.disabled = false); }
    };
    const controls = [btn(tr('دخول', 'Sign in'), () => auth(false), 'gold'), btn(tr('إنشاء حساب', 'Create account'), () => auth(true)),
      btn(tr('نسيت كلمة المرور', 'Reset password'), async () => {
        if (busy || !email.value || !email.checkValidity()) return;
        busy = true;
        try { await cloudResetPassword(email.value); toast(tr('إن كان البريد مسجلًا فستصلك رسالة الاستعادة.', 'If registered, this address will receive a reset email.')); }
        catch (error) { toast(message(error)); } finally { busy = false; }
      })];
    const dialog = modal(title, [el('p', { class: 'note' }, tr('دخول مستقل عن الملف المحلي. يلزم تأكيد البريد للحفظ السحابي. ستسجل الدخول مجددًا بعد إغلاق التطبيق.', 'Separate from the local profile. Email verification is required. Sign in again after restarting the app.')), email, password, controls]);
    return dialog;
  }
  let backup = null, revision = 0, loaded = false, busy = false;
  const status = el('p', { class: 'note', role: 'status' }, tr('حدّث الحالة لقراءة نسختك السحابية.', 'Refresh status to read your cloud backup.'));
  const act = async (fn) => {
    if (busy) return;
    busy = true; buttons.forEach((b) => b.disabled = true);
    try { await fn(); }
    catch (error) { if (error.message === 'CONFLICT') loaded = false; toast(message(error)); }
    finally { busy = false; buttons.forEach((b) => b.disabled = false); }
  };
  const refresh = async () => {
    await cloudRefreshIdentity();
    const result = await cloudSaveRequest();
    backup = result.save; revision = result.version; loaded = true;
    status.textContent = backup ? tr(`نسخة محفوظة بتاريخ ${backup.updatedAt} · المرحلة ${backup.profile.level}`, `Backup: ${backup.updatedAt} · Level ${backup.profile.level}`) : tr('لا توجد نسخة سحابية لهذا الحساب.', 'No cloud backup for this account.');
  };
  const confirm = (text, fn) => {
    const confirmation = modal(title, [el('p', {}, text), btn(tr('تأكيد', 'Confirm'), () => { confirmation.close(); act(fn); }, 'gold')]);
  };
  const buttons = [
    btn(tr('تحديث الحالة / أكّدت بريدي', 'Refresh / email verified'), () => act(refresh), 'gold'),
    btn(tr('إرسال رابط تأكيد البريد', 'Send verification email'), () => act(async () => { await cloudVerifyEmail(); toast(tr('أُرسل رابط التأكيد.', 'Verification link sent.')); })),
    btn(tr('رفع التقدم المحلي', 'Upload local progress'), () => {
      if (!loaded) return toast(tr('حدّث الحالة أولًا.', 'Refresh status first.'));
      if (db.cloudOwnerUid && db.cloudOwnerUid !== user.uid) return toast(tr('هذا التقدم مرتبط بحساب آخر. لا يمكن رفعه لهذا الحساب.', 'This progress belongs to another account and cannot be uploaded here.'));
      confirm(tr('سيُرفع تقدم هذا الجهاز ويستبدل النسخة السحابية الحالية إن وجدت. هل توافق؟', 'Upload this device’s progress and replace the current cloud backup, if any?'), async () => {
        const profile = cloudProfile(me());
        const result = await cloudSaveRequest('PUT', { version: revision, profile });
        db.cloudOwnerUid = user.uid; save();
        backup = { profile, ...result }; revision = result.version; loaded = true;
        status.textContent = tr('تم حفظ النسخة السحابية.', 'Cloud backup saved.');
      });
    }),
    btn(tr('استعادة النسخة السحابية', 'Restore cloud backup'), () => {
      if (!loaded || !backup) return toast(tr('حدّث الحالة وتأكد من وجود نسخة.', 'Refresh status and ensure a backup exists.'));
      confirm(tr('ستستبدل تقدم هذا الجهاز بالنسخة السحابية. هذه ليست عملية دمج. هل توافق؟', 'Replace this device’s progress with the cloud backup? This is not a merge.'), async () => {
        const latest = (await cloudSaveRequest()).save;
        if (!latest || latest.version !== backup.version) throw new Error('CONFLICT');
        if (!dialog.root.isConnected || document.querySelector('.screen.game')) return;
        Object.assign(me(), cloudProfile(latest.profile)); delete db.activeRound; db.cloudOwnerUid = user.uid; save();
        dialog.close(); onChange(); toast(tr('تمت استعادة التقدم.', 'Progress restored.'));
      });
    }),
    btn(tr('حذف النسخة السحابية', 'Delete cloud backup'), () => {
      if (!loaded || !backup) return;
      confirm(tr('حذف النسخة السحابية فقط؟ سيبقى الحساب والتقدم المحلي.', 'Delete only the cloud backup? Your account and local progress will remain.'), async () => {
        const result = await cloudSaveRequest('DELETE', { version: backup.version }); backup = null; revision = result.version; loaded = true;
        status.textContent = tr('حُذفت النسخة السحابية.', 'Cloud backup deleted.');
      });
    }),
    btn(tr('تسجيل خروج سحابي', 'Sign out of cloud'), () => {
      if (busy) return;
      cloudSignOut(); dialog.close(); openCloud(onChange);
    }),
  ];
  const dialog = modal(title, [el('p', { dir: 'ltr' }, user.email), status,
    el('p', { class: 'note' }, tr('نسخ احتياطي يدوي فقط؛ لا مزامنة تلقائية ولا متصدرون حقيقيون بعد. الخروج لا يحذف التقدم المحلي.', 'Manual backup only; no automatic sync or live leaderboard yet. Signing out does not erase local progress.')), buttons]);
  return dialog;
}
