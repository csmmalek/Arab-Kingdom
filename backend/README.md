# Arab-Kingdom — الخادم الحقيقي (Firebase + Cloudflare)

هذا المجلد يحتوي **الكود الحقيقي** للتشغيل السحابي: التحقق من هوية Firebase، وكتابة Firestore بمفتاح خدمة،
ونقاط التحالف، والمتصدرين، ولوحة المطور المحمية. لا يوجد أي محاكاة هنا، لكن التشغيل يتطلب **مشروعك**
(لا أملك مفاتيح مشروعك، ولا يمكن إنشاؤها من داخل بيئة التطوير).

## ١) Firebase (المصادقة + قاعدة البيانات)

1. أنشئ مشروعاً في <https://console.firebase.google.com> (مثلاً `arab-kingdom`).
2. **Authentication ← Sign-in method**: فعّل **Email/Password**.
3. **Firestore Database**: أنشئ قاعدة بيانات في وضع الإنتاج.
4. انشر القواعد من جذر المستودع:
   ```bash
   npm i -g firebase-tools
   firebase login
   firebase init firestore        # اختر مشروعك، والملفات الجاهزة: firestore.rules و firestore.indexes.json
   firebase deploy --only firestore:rules,firestore:indexes
   ```
5. من **Project settings ← General ← Your apps ← Web app** انسخ:
   `apiKey`, `projectId`, `authDomain`.

## ٢) إعداد التطبيق

من داخل اللعبة: **الإعدادات ← ☁️ الحساب ← إعداد الاتصال**، ألصق القيم واحفظ.
أو عدّل الملف `assets/config/backend.json` مباشرة:

```json
{
  "enabled": true,
  "apiKey": "AIza…",
  "projectId": "arab-kingdom",
  "authDomain": "arab-kingdom.firebaseapp.com",
  "workerUrl": "https://arab-kingdom-api.<account>.workers.dev"
}
```

بعد الحفظ يمكنك إنشاء حساب من **الإعدادات ← الحساب السحابي ← حساب جديد**. التقدم يُرفع تلقائياً بعد كل فوز.

## ٣) Cloudflare Worker (API حقيقي)

```bash
cd backend
npm i -g wrangler
wrangler login
wrangler deploy
wrangler secret put FIREBASE_API_KEY          # مفتاح الويب
wrangler secret put FIREBASE_SERVICE_ACCOUNT  # محتوى ملف مفتاح الخدمة JSON (سطر واحد)
wrangler secret put ALLOWED_ORIGIN            # مثال: https://csmmalek.github.io
```

مفتاح الخدمة: **Firebase Console ← Project settings ← Service accounts ← Generate new private key**.
⚠️ لا تضعه في المستودع ولا في الواجهة إطلاقاً؛ مكانه الوحيد سرّ Worker.

المنافذ الجاهزة:

| المسار | الطريقة | الوصف |
| --- | --- | --- |
| `/health` | GET | فحص الخدمة |
| `/me` | GET | `uid` + هل أنت مشرف |
| `/leaderboard?type=players\|clans&limit=50` | GET | المتصدرون من Firestore |
| `/score` | POST | تحديث نجوم/مرحلة الحساب بعد التحقق من الرمز |
| `/clan/join` | POST | انضمام ذرّي (append + increment) |
| `/clan/leave` | POST | مغادرة ذرّية |
| `/admin/users` | GET | للمشرفين فقط |

كل الطلبات تحتاج `Authorization: Bearer <Firebase ID Token>`، والـ Worker يتحقق منه عبر Google ثم يكتب بمفتاح الخدمة.

## ٤) المشرفون وأول تحالف

أنشئ المستندات من واجهة Firestore:

- `admins/{uid}` — أي حقل (مثلاً `note: "owner"`). عندها يظهر زر 🛠 Admin في الإعدادات.
- `clans/C-1` — `{ "name": "ICE GUARDIANS", "score": 0, "members": [], "memberCount": 0 }`
- اختياري: `users/{uid}` قبل أول دخول (وإلا يُنشأ تلقائياً من تقدم الجهاز).

## ٥) الأمان

- لا تُخزَّن كلمات المرور محلياً ولا في الكود؛ Firebase Auth فقط.
- المتصدرون والتحالفات تُقرأ للمسجلين، والكتابة في `clans` للمشرفين أو عبر الانضمام الذرّي المسموح.
- `clan_event_progress` لا يُكتب من العميل إطلاقاً؛ يُكتب من Worker بمعاملات.

## ٦) ما تبقّى لربط أحداث التحالف بالسحابة

الهيكل جاهز: أضف مسار `/event/contribute` في Worker يستخدم
`firestore.googleapis.com/.../clan_event_progress/{clanId}_{eventId}` مع
`fieldTransforms: [{ fieldPath: "clan_total_points", increment: { integerValue: "40" } }]`
داخل `:commit` واحد مع نقاط العضو — نفس النمط المستخدم في `/clan/join`.
