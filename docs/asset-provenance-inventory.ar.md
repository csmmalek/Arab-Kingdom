# جرد الأصول المضمّنة ومصادرها

مولد بواسطة `node tools/asset-provenance-audit.mjs`. الجرد للملفات المرشحة للتغليف وليس إثباتًا أن كل ملف يُعرض. وجود README/manifest **ليس تصريح ترخيص تلقائيًا**. المجموعات دون مستند تبقى غير متحققة حتى مراجعة الملف ومصدره.

## أصول ثبت توثيقها كمولّدة — لم تستبدل بعد

| الملف | بايت | وثيقة المصدر | SHA-256 |
|---|---:|---|---|
| assets/estate/harbor-restored.webp | 157334 | assets/scenes/SOURCES.md | 232f512156b6dbfa2bd5eb0787906c0aa7b43bf78beb209753dcc3dfafdfdb9c |
| assets/estate/harbor-ruined.webp | 164170 | assets/scenes/SOURCES.md | ea664bd6c1c6728578ba1f3e3a89a9c400d0bae3372eadbb6d6d613ab9db109f |
| assets/estate/oasis-restored.webp | 194310 | assets/scenes/SOURCES.md | 585347829be9667ec672e9e7f70a00bee0aace36aa0347f0a3a87f5136475bb8 |
| assets/estate/oasis-ruined.webp | 193124 | assets/scenes/SOURCES.md | e6276ea30211be3c8188e07d3e61e10cd5572ffa270321ad2294e3bbf5d0dda2 |
| assets/estate/palace-restored.webp | 244144 | assets/estate/README.md | e3d1c3c56a5203b20ab096b11739950e4b31cb54fbe7ba68e1ff15c5d0600f65 |
| assets/estate/palace-ruined.webp | 273836 | assets/estate/README.md | 41e1ab56168b67eb0fffb624353d32dc960572f7ae093bf8d0e842657c44ff89 |
| assets/gameplay/garden-castle.webp | 157824 | assets/gameplay/SOURCES.md | 9d86001a4c1f97b25948d9202a9a747a9f539e3d2bb4018f2f0b35a9c792da94 |
| assets/scenes/palace-home.webp | 152754 | assets/scenes/SOURCES.md | a98ee3d3ed32e96dfa450927a365596bc93db206287d7ea6170a66dcc4730d49 |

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
| assets/estate | 6 | 1226918 | 0 | assets/estate/README.md |
| assets/events | 6 | 342814 | 0 | غير متحقق |
| assets/fonts | 6 | 126744 | 0 | غير متحقق |
| assets/frames | 10 | 370668 | 0 | غير متحقق |
| assets/full_screens | 6 | 2961134 | 0 | غير متحقق |
| assets/gameplay | 9 | 248182 | 0 | assets/gameplay/SOURCES.md |
| assets/hud_elements | 27 | 282582 | 0 | غير متحقق |
| assets/match3_gems | 10 | 62694 | 0 | غير متحقق |
| assets/nav_icons | 5 | 28144 | 0 | غير متحقق |
| assets/new-boosters | 14 | 1344401 | 0 | assets/new-boosters/README.md |
| assets/pieces-kenney | 5 | 3782 | 0 | assets/pieces-kenney/LICENSE.md, assets/pieces-kenney/README.md |
| assets/relics | 20 | 561219 | 0 | assets/relics/README.md, assets/relics/UPSTREAM_ASSETS_LICENSE.md, assets/relics/UPSTREAM_ATTRIBUTION.md, assets/relics/manifest.json |
| assets/rewards | 2 | 1614 | 0 | غير متحقق |
| assets/scenes | 1 | 152754 | 0 | assets/scenes/SOURCES.md |
| assets/shop | 11 | 712485 | 0 | غير متحقق |
| assets/sounds | 11 | 223718 | 0 | assets/sounds/LICENSES.md, assets/sounds/manifest.json |
| assets/specials | 1 | 3237 | 0 | غير متحقق |
| assets/ui_icons | 21 | 48703 | 0 | غير متحقق |

## قرارات لا يجوز تجاوزها

- قطع gameplay موثقة كمقتطفات من مرجع المستخدم؛ هذا لا يثبت امتلاك حقوق النشر التجارية. يجب التحقق من الحق أو اختيار بديل مرخص متسق دون تغيير معرّفات المحرك والحفظ.
- Kenney CC0 موثق في pieces-kenney؛ وجود المجموعة البديلة لا يعني اعتمادها بصريًا أو مطابقتها لمرجع اللاعب.
- الصور الثماني أعلاه ما زالت ضمن الحزمة. لا يُعلن استيفاء شرط «كل الأصول خارجية» حتى استبدالها والتحقق من باقي المجموعات.
- الفيديو الجليدي القديم ونسخة موسيقى الجذر المكررة مستبعدان من حزمة الويب، لا حذف لملفات المصدر أو لحفظ اللاعبين.
- لا تثبت نسب CC0 في مستودع وسيط وحدها فحصًا قانونيًا مستقلًا؛ تبقى وثائق المصدر محفوظة.
