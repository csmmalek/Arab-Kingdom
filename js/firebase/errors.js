// Canonical Firestore structured error handler matching firebase-integration-rpc

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

export function buildFirestoreErrorInfo(error, operationType, path, auth) {
  const currentUser = auth?.currentUser || null;
  return {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path: path ?? null,
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId ?? null,
          email: provider.email ?? null,
        })) || [],
    },
  };
}

export function handleFirestoreError(error, operationType, path, auth) {
  const original=String(error?.code||'').replace(/^firestore\//,'');
  const code=original==='permission-denied'||/insufficient permissions|permission.denied/i.test(error?.message||'')?'permission-denied':original==='unavailable'?'unavailable':'unknown';
  throw Object.assign(new Error(code==='permission-denied'?'Permission denied':'Cloud request failed'),{code:`firestore/${code}`});
}

export function friendlyFirebaseError(err, lang = 'ar') {
  const raw = String(err?.code || err?.message || err || '');
  const ar = lang !== 'en';
  if(raw.includes('outbox/pending'))return ar?'حُفظ الطلب على الجهاز بانتظار تأكيد السيرفر. ستتم إعادة المحاولة تلقائيًا عند توفر الاتصال؛ الرصيد لم يُضف بعد.':'Request saved on this device awaiting server confirmation. It will retry automatically when connected; no balance has been granted yet.';
  if(raw.includes('outbox/already-confirmed'))return ar?'أكد السيرفر هذا الطلب سابقًا؛ حدّث الحساب لعرض الرصيد.':'Server already confirmed this request; refresh your account balance.';
  if(raw.includes('outbox/rejected'))return ar?'لم يقبل السيرفر الطلب أو انتهت صلاحيته. بقي التقدم المحلي محفوظًا، ولم تُضف مكافأة سحابية.':'Server rejected the request or it expired. Local progress remains saved; no cloud reward was granted.';
  if(raw.startsWith('outbox/'))return ar?'تعذر حفظ أو إرسال الطلب بأمان. تحقق من الحساب ومساحة الجهاز؛ لا تمسح بيانات التطبيق.':'Could not safely save or send the request. Check the account and device storage; do not clear app data.';
  if (raw.includes('permission-denied') || raw.includes('PERMISSION_DENIED')) {
    return ar ? 'لا تملك صلاحية تنفيذ هذه العملية' : 'Permission denied';
  }
  if (raw.includes('unauthenticated')) {
    return ar ? 'سجّل الدخول أولاً' : 'Please sign in first';
  }
  if (raw.includes('email-already-in-use')) {
    return ar ? 'هذا البريد مستخدم بالفعل' : 'Email already in use';
  }
  if (raw.includes('credential-already-in-use')) {
    return ar ? 'هذا الحساب مرتبط بحساب آخر بالفعل' : 'Credential already linked to another account';
  }
  if (raw.includes('invalid-credential') || raw.includes('wrong-password') || raw.includes('user-not-found')) {
    return ar ? 'بيانات الدخول غير صحيحة' : 'Invalid email or password';
  }
  if (raw.includes('weak-password')) {
    return ar ? 'كلمة المرور ضعيفة (6 أحرف على الأقل)' : 'Password must be at least 6 characters';
  }
  if (raw.includes('operation-not-allowed')) {
    return ar ? 'طريقة الدخول هذه غير مفعّلة في Firebase Console' : 'Sign-in method not enabled in Firebase Console';
  }
  if (raw.includes('offline') || raw.includes('network-request-failed') || raw.includes('unavailable')) {
    return ar ? 'تعذر الاتصال بخادم Firebase' : 'Unable to reach Firebase server';
  }
  if (raw.includes('cooldown')) {
    return ar ? 'اللفة المجانية قيد الانتظار' : 'Free spin is on cooldown';
  }
  if (raw.includes('already claimed')) {
    return ar ? 'تم استلام الهدية اليومية بالفعل' : 'Daily gift already claimed today';
  }
  if (raw.includes('Not enough gems')) {
    return ar ? 'الجواهر لا تكفي' : 'Not enough gems';
  }
  if (raw.includes('Not enough coins')) {
    return ar ? 'العملات لا تكفي' : 'Not enough coins';
  }
  if(raw.includes('popup-closed-by-user')||raw.includes('cancelled-popup-request'))return ar?'أُغلقت نافذة Google قبل اكتمال الدخول. إن لم تغلقها أنت، اضغط زر Google مجددًا لتجربة طريقة اختيار الحساب البديلة.':'Google sign-in closed before completion. If you did not close it, press Google again to try the alternate account chooser.';
  if(raw.includes('popup-blocked'))return ar?'المتصفح منع نافذة Google. اسمح بالنوافذ المنبثقة ثم أعد المحاولة.':'The browser blocked the Google popup. Allow popups, then try again.';
  if(raw.includes('google-no-accounts'))return ar?'لم تعثر خدمات Google على حساب متاح. تحقق من حسابات Google في إعدادات الهاتف وحدّث خدمات Google Play.':'Google services found no available account. Check device Google accounts and update Google Play services.';
  if(raw.includes('google-android-config'))return ar?'إعداد Google لهذا التطبيق غير مكتمل: يجب تسجيل اسم الحزمة وبصمة توقيع APK في Google Cloud. لا تحذف حسابك أو بياناتك.':'Google Android setup is incomplete: register this APK package and signing SHA-1 in Google Cloud. Do not delete your account or data.';
  if(raw.includes('google-client-config-missing'))return ar?'معرّف Google Web OAuth غير مضبوط في إعدادات اللعبة.':'Google Web OAuth client ID is missing from game configuration.';
  if(raw.includes('google-in-progress'))return ar?'نافذة تسجيل Google مفتوحة؛ أكملها أولًا.':'Google sign-in is already open; complete it first.';
  if(raw.includes('google-id-token-missing')||raw.includes('google-native-failed'))return ar?'لم يكتمل تسجيل Google الأصلي. تأكد من وجود حساب Google على الهاتف وتحديث خدمات Google Play، ثم أعد المحاولة.':'Native Google sign-in did not complete. Check that the device has a Google account and current Google Play services, then retry.';
  if (raw.includes('capacitor-google-native-plugin-required')) {
    return ar
      ? 'تسجيل Google داخل تطبيق Android يتطلب تفعيل إضافة Capacitor Native وSHA-1؛ استخدم البريد أو حساب الضيف حالياً'
      : 'Google Sign-In inside Android APK requires native Capacitor auth plugin and SHA-1 setup; use email or guest for now';
  }
  if (raw.includes('resource-exhausted') || raw.includes('Rate limit')) {
    return ar ? 'طلبات كثيرة جداً، انتظر لحظة ثم أعد المحاولة' : 'Too many requests; please slow down';
  }
  if (raw.includes('Level session already settled') || raw.includes('Level session expired')) {
    return ar ? 'انتهت صلاحية جلسة المرحلة أو سُوّيت مسبقاً' : 'Level session expired or already settled';
  }
  if (raw.includes('Cannot skip locked levels')) {
    return ar ? 'لا يمكن تخطي المراحل المغلقة' : 'Cannot skip locked levels';
  }
  if (raw.includes('banned')) {
    return ar ? 'هذا الحساب محظور' : 'This account is banned';
  }
  if (raw.includes('blocked')) {
    return ar ? 'التواصل محظور بين الحسابين' : 'Blocked between users';
  }
  return err?.message || (ar ? 'حدث خطأ في الاتصال بالخادم' : 'Server request failed');
}
