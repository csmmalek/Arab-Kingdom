# جرد الأصول المضمّنة ومصادرها

مولد بواسطة `node tools/asset-provenance-audit.mjs`. الجرد للملفات المرشحة للتغليف وليس إثباتًا أن كل ملف يُعرض. وجود README/manifest **ليس تصريح ترخيص تلقائيًا**. المجموعات دون مستند تبقى غير متحققة حتى مراجعة الملف ومصدره.

## أصول ثبت توثيقها كمولّدة — لم تستبدل بعد

| الملف | بايت | وثيقة المصدر | SHA-256 |
|---|---:|---|---|

## بدائل المشاهد الموثقة

- assets/estate/palace-ruined.webp · 36352 bytes · SHA-256 5f1a6f19d126957b39db27f61d1cacf1fccdbb0358e2020648dc01e67db19440 · assets/scenes/licensed-scenes.json
- assets/estate/palace-restored.webp · 42428 bytes · SHA-256 1ac97f5248309f4f4bace516eef65b1255b2a34e477ef74bd0f51e77e355ad9e · assets/scenes/licensed-scenes.json
- assets/estate/oasis-ruined.webp · 34210 bytes · SHA-256 9bdce42edc8793bc40e23e36c821337e030f19b65108b2abf8ab13d340a59b88 · assets/scenes/licensed-scenes.json
- assets/estate/oasis-restored.webp · 43108 bytes · SHA-256 d8367ac645cc7ddd2a973fbf2a3fb93a87545d49306a4be352b9167b7343336a · assets/scenes/licensed-scenes.json
- assets/estate/harbor-ruined.webp · 35110 bytes · SHA-256 9df32a685628d528d56c2c14dac50d98fccc94caa51b620b98f09b94a9af9022 · assets/scenes/licensed-scenes.json
- assets/estate/harbor-restored.webp · 40336 bytes · SHA-256 efb748c5533a911c008a9d182c5a2a8501a84fcb45d94211701e586f056d8880 · assets/scenes/licensed-scenes.json
- assets/scenes/palace-home.webp · 57874 bytes · SHA-256 fe2ea9909caccc776462e5412c527cd7cc18a3bd14bd84f80aa42cdf18e78c1b · assets/scenes/licensed-scenes.json
- assets/gameplay/garden-castle.webp · 16508 bytes · SHA-256 38ca623ecc52f0a4be0636fa488dff342226e6389b26550783e6f0de82fe3006 · assets/scenes/licensed-scenes.json

هذه تراكيب من أجزاء خارجية CC0 مع تعديلات تدرج/ألوان/مسار محلية، وليست صورًا منزّلة دون تعديل. لا تعني سلامة الملف اعتماد باقي المجموعات.

## مجموعات التغليف

| المجموعة | ملفات وسائط | بايت | مستبعد من التغليف | وثائق مصدر متاحة للمراجعة |
|---|---:|---:|---:|---|
| assets | 1 | 3125277 | 3125277 | غير متحقق |
| assets/audio | 1 | 2067884 | 0 | غير متحقق |
| assets/audio/action | 3 | 207363 | 0 | assets/audio/action/README.md, assets/audio/action/manifest.json |
| assets/audio/alternatives | 15 | 224757 | 224757 | assets/audio/alternatives/LICENSE.md, assets/audio/alternatives/README.md, assets/audio/alternatives/manifest.json |
| assets/audio/celebration | 5 | 67929 | 0 | assets/audio/celebration/LICENSE.md, assets/audio/celebration/README.md, assets/audio/celebration/manifest.json |
| assets/audio/designed | 20 | 2234100 | 2234100 | assets/audio/designed/README.md, assets/audio/designed/manifest.json |
| assets/audio/gameplay-music | 4 | 6416298 | 0 | assets/audio/gameplay-music/CREDITS.md, assets/audio/gameplay-music/UPSTREAM-LICENSE.md, assets/audio/gameplay-music/manifest.json |
| assets/audio/ion-sound | 21 | 275188 | 0 | assets/audio/ion-sound/LICENSE.md, assets/audio/ion-sound/README.md, assets/audio/ion-sound/manifest.json |
| assets/audio/kenney | 5 | 56365 | 0 | assets/audio/kenney/LICENSE.md, assets/audio/kenney/README.md |
| assets/audio/refined | 3 | 1744004 | 0 | assets/audio/refined/LICENSES.txt, assets/audio/refined/README.md, assets/audio/refined/manifest.json |
| assets/audio/victory | 2 | 132081 | 132081 | assets/audio/victory/LICENSE.md, assets/audio/victory/README.md, assets/audio/victory/source.json, assets/audio/victory/success-trumpets.source.json |
| assets/blockers | 118 | 1496650 | 0 | غير متحقق |
| assets/boosters | 6 | 28721 | 0 | غير متحقق |
| assets/buttons | 6 | 24882 | 0 | غير متحقق |
| assets/cards | 72 | 4549976 | 4549976 | assets/cards/SOURCES.md |
| assets/chests | 12 | 2923082 | 0 | assets/chests/README.md, assets/chests/manifest.json |
| assets/emoji | 35 | 433706 | 0 | غير متحقق |
| assets/estate | 6 | 231544 | 0 | assets/estate/README.md |
| assets/events | 6 | 342814 | 0 | غير متحقق |
| assets/fonts | 6 | 126744 | 0 | غير متحقق |
| assets/frames | 10 | 370668 | 0 | غير متحقق |
| assets/full_screens | 6 | 2961134 | 0 | غير متحقق |
| assets/gameplay | 9 | 106866 | 90358 | assets/gameplay/SOURCES.md |
| assets/hud_elements | 27 | 282582 | 32472 | غير متحقق |
| assets/match3_gems | 10 | 62694 | 0 | غير متحقق |
| assets/nav_icons | 5 | 28144 | 0 | غير متحقق |
| assets/new-boosters | 14 | 1344401 | 0 | assets/new-boosters/README.md |
| assets/pieces-kenney | 5 | 3782 | 0 | assets/pieces-kenney/LICENSE.md, assets/pieces-kenney/README.md |
| assets/relics | 20 | 561219 | 0 | assets/relics/README.md, assets/relics/UPSTREAM_ASSETS_LICENSE.md, assets/relics/UPSTREAM_ATTRIBUTION.md, assets/relics/manifest.json |
| assets/rewards | 2 | 1614 | 0 | غير متحقق |
| assets/scenes | 1 | 57874 | 0 | assets/scenes/LICENSED-SCENES.md, assets/scenes/SOURCES.md, assets/scenes/UPSTREAM-GLITCH-README.md, assets/scenes/licensed-scenes.json |
| assets/shop | 11 | 712485 | 0 | غير متحقق |
| assets/sounds | 11 | 223718 | 0 | assets/sounds/LICENSES.md, assets/sounds/manifest.json |
| assets/specials | 1 | 3237 | 0 | غير متحقق |
| assets/ui_icons | 21 | 48703 | 0 | غير متحقق |
| assets/ui-kenney | 2 | 2121 | 0 | assets/ui-kenney/LICENSE.md, assets/ui-kenney/README.md, assets/ui-kenney/manifest.json |

## قرارات لا يجوز تجاوزها

- قطع gameplay موثقة كمقتطفات من مرجع المستخدم؛ هذا لا يثبت امتلاك حقوق النشر التجارية. يجب التحقق من الحق أو اختيار بديل مرخص متسق دون تغيير معرّفات المحرك والحفظ.
- Kenney CC0 موثق في pieces-kenney؛ وجود المجموعة البديلة لا يعني اعتمادها بصريًا أو مطابقتها لمرجع اللاعب.
- تحققت الأداة من بدائل المشاهد الثماني وبصماتها. لا يُعلن استيفاء شرط «كل الأصول خارجية» قبل مراجعة المجموعات الأخرى؛ التراكيب تشمل تعديلات برمجية محلية موثقة.
- الفيديو الجليدي القديم ونسخة موسيقى الجذر المكررة مستبعدان من حزمة الويب، لا حذف لملفات المصدر أو لحفظ اللاعبين.
- لا تثبت نسب CC0 في مستودع وسيط وحدها فحصًا قانونيًا مستقلًا؛ تبقى وثائق المصدر محفوظة.
