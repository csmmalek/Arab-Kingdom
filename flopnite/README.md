# Flopnite Arena 👑

لعبة ساحة سريعة تعمل في المتصفح وعلى الهاتف، مبنية بـ HTML/CSS/JavaScript مع طبقة Three.js محلية اختيارية؛ لا تحتاج إلى CDN أو تنزيل runtime dependencies.

> **مهم:** هذه نسخة HTML5/PWA مستقلة مستوحاة من آلية مشروع [flopnite-ue4](https://github.com/chris-gong/flopnite-ue4). ليست نسخة مُجمّعة من Unreal Engine. المشروع الأصلي يستخدم Unreal Engine 4.22.2 وAmazon GameLift على Windows؛ لذلك لا يمكن تحويله إلى APK أو موقع ويب بمجرد نسخ ملفاته. مجلد `www/` جاهز لـ Capacitor، ويمكن بناء APK عبر Workflow الخاص في المستودع الجذري.

## المزايا

- ساحة 12 لاعبًا: اللاعب + 11 بوتًا.
- حركة بـ WASD/الأسهم، تصويب بالماوس، وإطلاق بالنقر.
- تحكم باللمس: عصا حركة، إطلاق بتصويب تلقائي، قفز، تعبئة، علاج، تبديل الأسلحة، واختيار نوع البناء والمادة.
- مسدس وبندقية وشوزن وفأس؛ لكل سلاح مخزنه وذخيرته الاحتياطية وإعادة التعبئة.
- حصاد الخشب والحجر والحديد بالفأس، وصناديق تمنح الصحة والدرع والذخيرة والأسلحة والمواد.
- جدار ومنحدر وأرضية بثلاث مواد؛ الجدار يحمي اللاعب وتحطمه الطلقات.
- عاصفة منكمشة مع ضرر خارج المنطقة الآمنة.
- عرض Canvas ثنائي الأبعاد وThree.js ثلاثي الأبعاد بتبديل فوري؛ النماذج والمؤثرات هندسية محلية دون صور أو نماذج خارجية.
- إيقاف مؤقت، إعادة الجولة، مؤثرات صوتية، وPWA مع تخزين العناصر المستخدمة للعمل دون اتصال.
- متصدرون عبر Supabase مع حفظ محلي تلقائي عند انقطاع الشبكة.

> اللعب الحالي فردي ضد bots؛ المتصدرون online، لكن لا توجد غرفة multiplayer حقيقية بين لاعبين.

## التحكم

- **الكمبيوتر:** WASD/الأسهم للحركة، الماوس للتصويب والإطلاق، `Shift` للسرعة، `1–4` للأسلحة، `R` للتعبئة، `H/K` للضمادة/الدواء، `E` للجدار، `C` للمنحدر، `F` للأرضية، `M` لتبديل المادة، و`Space/J` للقفز.
- **الهاتف:** عصا الحركة يسارًا، وأزرار الإطلاق والبناء والقفز والتعبئة والعلاج والأسلحة ونوع البناء والمادة في أسفل الشاشة.
- **تبديل العرض:** زر `3D/2D` في أعلى اللعب؛ يبقى Canvas متاحًا كبديل عند عدم دعم WebGL.

## التشغيل محليًا

من مجلد `flopnite`:

```bash
npm test
npm run dev
# افتح http://localhost:3000
```

أو:

```bash
npm run prepare   # ينشئ www/ جاهزًا لـ Capacitor وGitHub Pages
```

## بنية المشروع

| المسار | الوصف |
|---|---|
| `index.html` | الواجهة العربية والقوائم وHUD |
| `css/style.css` | تصميم متجاوب للهاتف والكمبيوتر |
| `js/core.js` | محرك اللعب المنفصل عن DOM وقابل للاختبار |
| `js/game.js` | الرسمCanvas والتحكم باللمس والماوس وحلقة اللعب وتبديل العرض |
| `js/three-scene.js` | النماذج الهندسية والمؤثرات والكاميرا والتزامن مع Three.js |
| `js/vendor/` | Three.js r180 المحلي ورخصة MIT |
| `js/leaderboard.js` | المتصدرون عبر Supabase مع fallback محلي |
| `sw.js` | Cache offline ودعم PWA |
| `tools/prepare-www.mjs` | تجهيز مجلد الويب |
| `../.github/workflows/flopnite-android.yml` | بناء APK عبر GitHub Actions من مستودع Arab-Kingdom |
| `.github/workflows/pages.yml` | نشر GitHub Pages عند استخدام مجلد Flopnite كمستودع مستقل |

## Supabase

المتصل بالمحادثة يستخدم مشروع `Arab Kingdom` الحالي. جدول `fn_scores` مستقل عن جداول Arab Kingdom الأخرى:

```sql
player_name text
score integer
kills integer
placement integer
created_at timestamptz
```

RLS تسمح بـ `SELECT` و`INSERT` فقط للدورين `anon` و`authenticated`؛ ولا توجد صلاحية `UPDATE` أو `DELETE` للزائر. مفتاح `publishable` الموجود في `js/leaderboard.js` مخصص للواجهة العامة، ولا يوجد أي `service_role` أو مفتاح سري في المشروع.

## بناء APK عبر GitHub Actions

الـ Workflow الجذري `.github/workflows/flopnite-android.yml` يبني نسخة debug باستخدام Node 24 وJava 21 وCapacitor 9. يعمل تلقائيًا عند دفع تغييرات `flopnite`، ويعمل يدويًا من **Actions → Build Flopnite APK → Run workflow**.

ينتج الـ Workflow ملف `Flopnite-Arena.apk` كملف Artifact ضمن Actions، ولا ينشر release تلقائيًا. APK الناتج تجريبي؛ نشره على Google Play يحتاج signing key وعداد إصدار وسياسة متجر.

## المصدر والحقوق

المصدر الأصلي متاح بـ MIT License: https://github.com/chris-gong/flopnite-ue4
انظر `THIRD_PARTY_NOTICES.md`. كما يستخدم عرض Three.js رخصة MIT؛ النص الكامل في `js/vendor/THREE-LICENSE.txt`.
