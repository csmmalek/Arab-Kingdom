# Optional local guardian battles

## Architecture and access
- `BossGame` extends the existing `Game` engine. The standard engine, generated campaign levels, server API and economy are unchanged.
- Five guardian definitions live in `js/core/bosses.js`; region portraits and health/armor HUD are in `js/ui/bosses.js`.
- Open Home → Kingdom atlas → View levels → guardian card. Unlock requires completing the region's tenth level (10, 110, 210, 310, 410) in contiguous local progression.
- Encounters reuse the existing production board, input, match detection, gravity, chain reactions, obstacle art/damage, helpers and animation timeline. No second Match-3 implementation.

## Rules actually implemented
1. Each arena contains a shared 2×2 giant obstacle as the guardian core, with customized maximum health, and two or three existing three-hit armored overlays.
2. Core damage is blocked until all armor overlays are destroyed. Existing special attacks deal two armor HP; matches/adjacency deal one.
3. Exposed core takes two HP from a special blast versus one from ordinary adjacency. Shared 2×2 identity still allows only one hit per wave (not one hit per covered cell).
4. At half health without armor, phase becomes enraged. Attack cadence changes to every two moves.
5. The guardian periodically summons a regional overlay (ice/thick ice/chain), at most two simultaneously. It never covers existing obstacles, keys, or special pieces. No attacks after core defeat or after the last move.
6. Existing objectives are destruction of the armor and the core. The inherited `checkEnd()` decides victory/defeat.
7. Fixed starting board specials introduce useful combinations. Paid inventory tools, extra-move continues, co-op and rescue bonuses are not available in this optional mode. Replay starts a new encounter.

## Presentation and persistence
- Region-tinted original guardian portraits, armor and health bars, phase labels, attack countdown, core rune and impact ring for summoned hazards.
- Victory medallion reveal is nonblocking: replay/home buttons are immediately available. Reduced-motion disables reveal/phase animations.
- Owner captured at start; victory stored in `arab-kingdom-guardians-v1:<owner>` as one deduplicated guardian ID. No campaign journal entries, local garden stars, cloud credits, coins or gems from boss replays.
- Defeat does not alter campaign progress. Account/login, multiplayer, payment, notification and alliance-event integrations are untouched.

## Verification performed
- 136 unit tests pass. Six added guardian cases cover definitions/engine reuse, immunity, armor/core special counters, shared-object wave deduplication, victory and attack suppression, hazard bounds/special protection, rage cadence, deterministic actions, campaign non-mutation and victory record validation.
- `tools/bosses-audit.mjs`: locked/unlocked actual atlas card, actual pointer-driven board move, 320×568 / 390×480 / 390×844 HUD/board bounds, defeat/retry and victory persistence via existing result fixtures; reload; no campaign star/journal farming. Result fixtures do not claim natural board completion.
- `tools/boss-balance-audit.mjs`: deterministic one-step greedy solver won all five encounters at seed 123. This is a smoke check only, not proof of all-seed solvability, human difficulty or production balance.
- Atlas, existing garden reload/build progression, merged lobby/board, helper VFX and wheel Arabic/English layout regression audits pass.
- Production helper audit now samples animation frames instead of a late wall-clock timeout; a heavily scheduled sandbox could otherwise sample after the effect had expired.

## Limits and follow-up
These are first playable guardian encounters, not a finished commercial boss roster. They reuse existing obstacle materials and share a common armor/core structure, with differences in health, armor count, attacks and region presentation. Dedicated large creature art, more elaborate guardian-specific mechanics, human difficulty tuning, sound/ambience per guardian, real-device performance and replay capture remain outstanding. All changes are after APK 33 and are not yet in an APK.
