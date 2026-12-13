# Victory presentation

Shipped to source, not a new APK: production win path calls victoryArt + celebrateVictory. Stars are awarded by the pre-existing rules; presentation grants nothing. Garden/local wallet rewards are read from the actual persisted delta, not an invented cloud balance.

- Modal entrance: 520ms, translateY 36→0 and scale .82→1, cubic-bezier(.22,1.2,.36,1).
- Medal: 700ms, initial scale .3 and −20° to overshoot 1.12/+5° then settle.
- Stars: 520ms each, delay 360/590/820ms, opacity and translateY −55px→4px→0; center anchor. Only earned stars animate, remaining stars stay gray.
- Reward one-shots scheduled 650/880/1110ms, quiet volume .32.
- 36 bounded confetti elements with fixed deterministic spread and 1700–2240ms travel; removed on finish. No economy writes in renderer.
- Light rays: 4800ms one-shot rotation, not endless pulsing.
- External fanfare: Kenney SAX07, original bundled Ogg, no synthesis. Existing music unchanged.
- Reduced motion: all stars immediately visible, no motion/particles. Existing mute/background lifecycle still applies. Timers/animations cancel when dialog removed or document hidden; cleanup after 5200ms.

Verified with tools/victory-audit.mjs: 1/3-star states, animations, 36-particle bound, Ogg decode, close, reduced motion, and actual game's current.win() end route. The production test forces a win to reach UI; it does not claim a real completed playthrough or cloud reward verification. Existing audio and offline primary audits also pass. Standalone victory-preview.html uses the same presentation module without awarding currency or inventory.
