# سجل مقارنة السلوك المُتحقَّق منه — Arab-Kingdom

تاريخ التسجيل: 2026-12-13T05:28:31.989Z

| المحور | الملاحظة قبل الإصلاح (من فحص الشيفرة) | السلوك المسجّل بعد الإصلاح (مُتحقَّق منه بالتنفيذ) |
|---|---|---|
| التبديل الفوري أثناء السقوط | نقر أداة/معزز أثناء `resolveSwap` كان يسقط `pendingSwaps`؛ وتبديل أثناء `cascade` يفحص اللوحة كاملة؛ و`flushFrames` يقتطع الانتظار عند `280ms`. | acceptedMidFall=true, fallMovesCols=0,1,2, stepAfterSwap=clear, swap2Cleared=true, col0PreservedUntilCascade=true, closedTurns=2 |
| تبديل عادية بأداة | `combo` كانت تفحص اللوحة كاملة لا خلايا السحبة. | tnt+5match => createdLight=true, survivedBlast=true |
| دمج Light Ball + أداة | لقطتا `transform` و`clear` كانتا تصدران معاً فتُمحى القطع قبل رؤية التحوّل. | step1=transform (fx=zap, transformedCells=13), step2=clear (blasts=13) |
| السقوط وتكسير العوائق | منحنى السقوط كان يتباطأ في نهايته، و`ice2` كان يظل بصورة واحدة عند `hp=1`. | fallDuration(1..7)=1:160ms 2:191ms 4:235ms 7:283ms, timings(swap/clear/transform)=145/185/280ms, ice2Art(hp2->hp1->broken)=match3_gems/ice2 -> match3_gems/ice1 -> null |
| الأصوات المرخّصة | غياب تمييز نبرة المروحة والشعاع الضوئي والسحبة المرفوضة. | hasCreateOscillator=false, hasTonesTable=false, externalSfxCount=10, localMusic=./Winter_season.mp3 |
| تدرّج الصعوبة | غياب وسم `tier` واضح للمراحل الصعبة والملكية رغم وجود التدرّج العددي. | tiers={"normal":345,"hard":112,"super":43}, level1(colors=4,tier=normal), level25(tier=hard), level80(colors=5,tier=super) |
