# برومبت جاهز — ترحيل Arab-Kingdom إلى Cloudflare بالكامل

> انسخ النص التالي كما هو وأعطه لأي مساعد برمجي (أو لي في جلسة جديدة).

---

## الدور
أنت مهندس Backend + Full-stack. مهمتك ترحيل لعبة **Arab-Kingdom** من الاعتماد على Firebase إلى **Cloudflare وحده** (Workers + D1)، مع الحفاظ على كل ميزات اللعبة الحالية، وبدون أي محاكاة أو بيانات وهمية.

## السياق التقني
- المستودع: `csmmalek/Arab-Kingdom` — الفرع: `arena/1fdf1980-arab-kingdom` (لا تدفع إلى `main` ولا تفتح PR لفرع آخر).
- الواجهة: JavaScript ES modules خام بلا bundler، CSS واحد، Capacitor لبناء APK عبر GitHub Actions.
- موجود بالفعل:
  - `js/core/backend.js` + `js/core/firestore.js` → طبقة Firebase REST (دخول، ملف لاعب، متصدرون، تحالفات).
  - `js/ui/account.js` → شاشة الحساب السحابي (إعداد/دخول/ملف).
  - `js/ui/screens.js` → المتصدرون، التحالفات، الإعدادات، بوابة المشرف.
  - `js/ui/admin.js` → لوحة المطور (محلية + صفحة «السحابة»).
  - `backend/worker.js` + `backend/wrangler.toml` → Worker مبدئي يتحقق من Firebase ويعمل بمفتاح خدمة.
  - `assets/config/backend.json` → إعداد الاتصال.
  - اختبارات `node --test tests/*.test.mjs` (33 اختباراً ناجحاً).
- المطلوب: **Cloudflare فقط**؛ Firebase يبقى مزوّداً بديلاً اختيارياً، لا الافتراضي.

## المطلوب تنفيذه

### 1) Worker + D1
- مخطط D1 (`backend/schema.sql`) بجداول:
  - `users(id TEXT PK, email TEXT UNIQUE, pass_hash TEXT, salt TEXT, name TEXT, role TEXT DEFAULT 'player', level INT, stars INT, coins INT, gems INT, frame TEXT, clan_id TEXT, recovery_hashes TEXT, created_at INT, updated_at INT)`
  - `sessions(id TEXT PK, user_id TEXT, refresh_hash TEXT UNIQUE, created_at INT, expires_at INT, revoked INT DEFAULT 0)`
  - `clans(id TEXT PK, name TEXT, score INT DEFAULT 0, owner_id TEXT, member_count INT DEFAULT 0, created_at INT)`
  - `clan_members(clan_id TEXT, user_id TEXT, role TEXT, joined_at INT, PRIMARY KEY(clan_id,user_id))`
  - `event_progress(clan_id TEXT, event_id TEXT, user_id TEXT, points INT, claimed TEXT, updated_at INT, PRIMARY KEY(clan_id,event_id,user_id))`
  - `login_attempts(key TEXT, count INT, reset_at INT, PRIMARY KEY(key))`
  - فهارس للبريد والنقاط، و`seed.sql` فيه مشرف واحد + 3 تحالفات تجريبية.
- ربط D1 في `wrangler.toml` عبر `[[d1_databases]]` مع `database_id` كنص واضح.

### 2) المصادقة (بدون Firebase)
- `POST /auth/signup` `{email,password,name}` → `{access, refresh, user}`.
- `POST /auth/login`، `POST /auth/refresh` (تدوير إلزامي للـrefresh)، `POST /auth/logout`، `GET /me`.
- كلمة المرور: `PBKDF2-SHA256` ≥ 150,000 تكرار + `salt` عشوائي 16 بايت + مقارنة بزمن ثابت.
- Access Token: JWT HS256 عمره 15 دقيقة، يُوقَّع بـ`crypto.subtle`، ويحمل `sub`, `role`, `exp`, `iss`.
- Refresh: 32 بايت عشوائي، يُخزَّن **SHA-256 فقط**، عمره 30 يوماً، يُدوَّر عند كل استخدام ويُبطَل السابق.
- **أكواد استعادة**: 10 أكواد لمرة واحدة تُولَّد عند التسجيل وتُعاد مرة واحدة للمستخدم مخزّنة مُهشَّرة، و`POST /auth/recover` `{email, code, newPassword}`.
- حد محاولات: 10/دقيقة لكل (IP + بريد) عبر جدول `login_attempts` في D1.

### 3) بيانات اللعبة
- `GET /leaderboard?type=players|clans&limit=50` مع ترتيب تنازلي و`limit` مقيّد.
- `POST /score` لتحديث `stars/level/coins/gems` **للمستخدم نفسه فقط** من الرمز، لا من الـbody.
- `POST /clan/join` و`POST /clan/leave`: معاملة/دفعة ذرّية (`DB.batch`) تضمن تحالفاً واحداً لكل لاعب و`member_count` صحيحاً، وتعطي 409 عند الانضمام المكرر.
- `POST /event/contribute` `{clanId,eventId,points}`: تحقق أن المستخدم عضو، ثم `INSERT … ON CONFLICT DO UPDATE points = points + ?` ذرّياً.
- `POST /event/claim` `{clanId,eventId,tier}`: تحقق من الهدف + الحد الشخصي + عدم الصرف سابقاً، وأعد الجوائز مرة واحدة فقط.
- `/admin/users`, `/admin/clan`, `/admin/ban` محمية بـ`role='admin'` من قاعدة البيانات (لا من الواجهة).

### 4) الشكل العام
- استجابات JSON ثابتة: `{ ok: true, data }` أو `{ error: 'CODE', message }`.
- CORS بمصدر مسموح من `ALLOWED_ORIGIN` (يدعم `*` للتجربة)، ومعالجة `OPTIONS`.
- تحقق من كل مدخل (بريد صالح، كلمة مرور ≥ 8، حدود أطوال، `limit` بين 1 و100)، وحد لحجم الـbody.
- لا تسجّل كلمات المرور أو الرموز في `console.log`.

### 5) الواجهة
- أضف `js/core/cloudflare.js` بنفس واجهة `backend.js` الحالية: `signUp/signIn/signOut/restore/loadProfile/saveProfile/topPlayers/listClans/joinClan/leaveClan/isAdmin/queueProfileSync`.
- مبدّل مزوّد في `assets/config/backend.json`: `{ "provider": "cloudflare", "apiBase": "https://…workers.dev" }` مع دعم `provider: "firebase"`.
- جلسة محفوظة + تجديد تلقائي عند 401، وإعادة المحاولة مرة واحدة بعد التجديد.
- شاشة الحساب: تسجيل/دخول/خروج/استعادة بكود، عرض اسم البريد، رفع/تنزيل التقدم.
- المتصدرون والتحالفات تُقرأ من الـAPI عند تفعيل Cloudflare.
- بوابة المشرف: لا يظهر زر Admin إلا بعد `GET /me` يُرجع `admin: true`.
- إذا لم يُضبط `apiBase` أو فشل الاتصال: رسالة واضحة «غير متصل — أضف رابط Cloudflare»، **واستمرار اللعب محلياً** بلا أي بيانات وهمية على السحابة.
- كل النصوص عبر `js/ui/i18n.js` (عربي/إنجليزي) وتصميم RTL الحالي دون تغيير الهوية البصرية.

### 6) النشر والتوثيق
- `backend/wrangler.toml` جاهز (D1 + vars)، `backend/.dev.vars.example`.
- `backend/README.md`: `wrangler login`, `d1 create`, `d1 execute --file=schema.sql`, `secret put JWT_SECRET`, `secret put ALLOWED_ORIGIN`, `deploy`.
- تحديث `README.md` الرئيسي بقسم Cloudflare ومخطط التدفق.
- لا مفاتيح ولا أسرار داخل المستودع إطلاقاً.

### 7) الاختبارات والتسليم
- حافظ على نجاح `npm test`.
- أضف اختبارات لطبقة العميل بموك `fetch`: تسجيل/تجديد/403/408، واختبارات لمنطق الاستعادة والتحقق.
- اختبار دمج Worker بـ`vitest` + `@cloudflare/vitest-pool-workers` أو `miniflare` إن أمكن (اختياري لكن مفضّل).
- في النهاية: `node --check` على كل ملفات JS، ثم بناء APK عبر `gh workflow run "Build Android APK" --ref arena/1fdf1980-arab-kingdom`، وتأكد من نجاح التشغيل، وأعطِ رابط الإصدار.

## قيود صارمة
1. **لا تحذف أو تُعِد كتابة** الميزات الموجودة (الأحداث الأسبوعية/الشهرية، الدردشة والإيموجي، الفيديو والثلج، قطع المساعدة، عجلة الحظ، الإطارات).
2. **لا محاكاة**: لا بيانات أعضاء مزيفة، ولا استجابات وهمية، ولا «demo mode» في مسار السحابة.
3. لا دفع إلى `main`، ولا commit لأسرار أو مفاتيح.
4. لا مكتبات ثقيلة: استخدم WebCrypto و`fetch` المدمجين.
5. أي تعديل على الواجهة يكون إضافة/ربطاً فقط، وليس تغييراً لسلوك اللعب.

## معايير القبول
- [ ] تسجيل حساب → خروج → دخول → استعادة بكود استعادة، كلها تعمل من طرف إلى طرف.
- [ ] Access Token منتهي يُجدَّد تلقائياً دون أن يلاحظ اللاعب.
- [ ] محاولة تعديل بيانات لاعب آخر تُرفض (403) حتى مع body معدّل.
- [ ] انضمام/مغادرة تحالف ذرّيان ولا ينتج عنهما عضو مكرر أو عدّاد خاطئ.
- [ ] المتصدرون يعيدون بيانات D1 الحقيقية مرتبة.
- [ ] زر لوحة المطور يظهر فقط لمستخدم `role='admin'`.
- [ ] بلا إعداد: اللعبة تعمل محلياً وتظهر رسالة «غير متصل» بلا أي طلبات وهمية.
- [ ] `npm test` أخضر، وAPK جديد منشور كإصدار.
- [ ] `backend/README.md` يشرح النشر خطوة بخطوة دون الحاجة لأسئلة.

## المخرجات المطلوبة في الرد النهائي
1. قائمة الملفات المضافة/المعدّلة.
2. أوامر النشر بالترتيب.
3. ما يجب أن أفعله بعد النشر (رابط Worker + أي إعداد).
4. روابط APK والإصدار.

---

## نسخة مختصرة (لسطر واحد)
> رحّل Arab-Kingdom إلى Cloudflare فقط: Worker + D1 بمصادقة ذاتية (PBKDF2 + JWT + refresh rotation + أكواد استعادة)، مع مسارات auth/leaderboard/clans/events/admin، ومحوّل عميل جديد `js/core/cloudflare.js` بنفس واجهة `backend.js`، وواجهة عربية RTL، واختبارات، وAPK — بلا محاكاة وبلا أسرار في المستودع وبلا تعديل على `main`.
