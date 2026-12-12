# Arab Kingdom — controlled enhancement plan

## Architecture review (2026-12-10 session)
- `js/core/engine.js`: deterministic seeded 8×8 Match-3 simulation, frame snapshots, chained specials and blockers. Keep simulation API and IDs stable.
- `levels.js`, `defs.js`, `moves-table.js`: existing level generation, obstacle catalog and tuning. Reuse rather than another engine.
- `game-view.js` consumes frames; `fx-timeline.js` computes impact dependencies; `booster-fx.js` and `hero-canvas.js` render effects. `piece-motion.js`, `impact-motion.js`, `helper-motion.js` isolate motion.
- `store.js` holds session/preferences; `checkpoint.js` already provides local round snapshots (not online proof). `garden.js` implements isolated device-only restoration. Never merge local wallets directly into Firebase.
- Firebase client modules and `functions/src` provide real accounts/economy/social APIs; emulator security tests gate Android builds. Payment, notifications, multiplayer, alliance events are excluded from this expansion.
- Existing decoded-buffer audio manager controls lifecycle/mute; improve assets and cues without adding a second audio system.
- Existing `prefs.js` supports quality/power/reduced animation. Extend those controls, not another settings system.
- Existing commerce, wheel, garden, obstacle art, font files, licensing and audits are reused.

## Phase gates
1. Design tokens and responsive component styling; retain downloaded fonts; RTL and short/wide viewport checks.
2. Complete production/preview effect parity, interruption cleanup, motion dependencies. Do not move damage ahead of impact.
3. Controlled VFX and licensed realistic audio, retaining music and lifecycle settings.
4. Polish existing navigation, wheel, profile, shop, dialogs; correct semantics of icons. Do not fake unavailable services.
5. Add opt-in region/milestone-boss content only after deterministic simulation tests; do not silently retune existing campaign objectives.
6. Extend existing garden restoration into building; companions/artifacts require persisted ownership and explicit balanced ability tests.
7. Local statistics/achievements first; bounded deterministic replay only with seed/actions/version, not as a trusted online reward proof. Dynamic hazards must preserve solvability and objectives.
8. Existing test suite + actual browser gameplay, combinations, material damage, navigation/RTL/mobile/interruptions; emulator security; APK signature and checksum. Real-device 60 FPS remains unverified until measured.

## Delivery boundaries
- APK 32 is a snapshot before the new phase work: home video and latest helper artwork/flight changes, existing features, no expansion claims.
- Previous CI debug key was ephemeral. Cannot guarantee upgrading a differently signed installed APK without that original key.
- Debug keystore is now cached in Actions; cache eviction can still lose it. Secure permanent release signing needs repository-secret permissions (current GitHub integration returns HTTP 403 for Actions secrets). Do not commit private signing material.
- Verify every published APK with apksigner, include certificate report and SHA-256 digest. No bypass of Android signature checks.
- Production backend deployment remains blocked; no cloud-sync completion claims without acknowledgement from real server.

## Implemented after APK 32
- Phase 1 foundation: shared royal colors, spacing, typography usage, radii, shadows, focus and timing tokens; component CSS on actual index page; short-height home adjustments; real heart icon in life purchase and wheel.
- Phase 2/3 production parity: split-sprite rockets, body/rotor flight, carried special art, double-light anticipation/expanding nova, impact-dependent chain timing and jagged multistroke lightning. No engine/result changes.
- Five original downloaded CC0 Ogg cues integrated into existing audio manager for click/swap/land/reward/hammer. This is a limited asset replacement, not a claim that all sound design is complete.
- Wheel frame/hub polish and reduced-motion spin; closing cancels RAF/finish handler/timers. Acknowledged server wallet applied before visual spin, not replayed as a stale wallet on animation completion. Delayed responses guarded against account switch.
- Tests: 125 unit tests; hero, light, actual production helper, audio lifecycle/decode, merged gameplay/routes, chat layout, royal wheel RTL/English/short viewport audits pass. Browser timings are sandbox observations, not phone FPS measurements.

## Still outstanding
Phases 1–4 are partial, not declared complete. Full home/map/shop/profile/inventory redesign, entire realistic audio library, ordinary piece replacement, daily missions, offline wallet/gameplay + verified cloud replay, boss fights, five distinct region environments/audio/obstacles, further buildings, companions, artifacts, dynamic hazards, achievements and replay remain unimplemented. No empty menu or fake unlock is substituted for those systems. Existing backend integration/deployment limitations remain unchanged.

## Next implemented slice — kingdom atlas and journal
See `docs/kingdom-atlas.md` for exact behavior and limitations. Actual home navigation, five original region illustrations/environments on the local board, all 500 level slots with contiguous local progression, and four derived local achievement badges are now implemented. Local per-level completed-round statistics persist and retain bests. No server wallet or campaign API was changed. Region-specific mechanics/audio and bosses remain outstanding, so phase 5 is still partial. Unit count is now 130; actual board-move, persistence/result fixture, reload, identity isolation, Arabic/English/mobile atlas checks and existing regression audits pass. These changes are after APK 33 and have not yet been packaged in a new APK.

## Next implemented slice — optional guardian encounters
Five local guardian encounters now launch from actual atlas cards after a region's tenth level. They extend the existing engine with armor-gated shared cores, special-attack counters, exposed/enraged phases, bounded telegraphed overlay attacks, actual production-board HUD and deduplicated owner-scoped victory medallions. No campaign wallet, garden-star or journal farming; no payment/co-op/extra-move bypass. See `docs/guardian-battles.md` for rules, audits and limits. 136 unit tests plus browser regression audits pass; a fixed-seed greedy smoke solver won 5/5 encounters (not human tuning or all-seed proof). Phase 5 remains partial: bespoke boss mechanics/art/audio and wider region gameplay expansion are not declared complete. Changes remain after APK 33.

## Screenshot feedback correction
- Fixed actual home overlap: garden/atlas actions share an in-flow responsive row instead of the garden button's inherited absolute position. Explicit order separates shortcuts, character/wheel, level banner and Play. Screenshot reviewed; automated rectangle checks include both controls and king at four mobile sizes in Arabic/English.
- Reworked propeller: restrained lift (max 18 px), bank (max 5°), and scale; ground-following shadow; corrected flattened-source alpha masks so the rotor cannot rotate a duplicate belly. Perspective blade spin replaces rotating the entire rectangular sprite. Production and preview reuse the motion function.
- Light-ball arcs are thicker (12/5/1.8 layered strokes, scaled in production), and selected targets retain visible connections during selection.
- Single TNT footprint changed from 5×5 to 3×3 (center + eight neighbors; clipped at board edges). Special combinations and chained activations retain their existing rules. Blast drawing is clipped to its actual affected square so light/fire cannot suggest damage to extra cells.
- 138 unit tests pass; home layout, production helper alpha/animation, complete-preview real moves/combos, guardian and atlas regression audits pass. No new APK built for this correction.

## Circular addition entries and wheel presentation
Home kingdom, garden and wheel additions now share `featureEntry`: a true circular medallion with an external name below. Old wheel absolute-position/height styles are explicitly reset; horizontal overflow is available for future additions. Wheel uses a warmer material palette, raised rim/hub, 24 pins and pointer deflection synchronized to segment ticks. A clearly labeled no-reward/no-charge motion preview uses the same wheel animation, without backend calls or wallet mutation; real spins remain server-authoritative. Home four-size Arabic/English circle/non-overlap, wheel preview/wallet invariance and atlas audits pass. Existing garden is still a simple local restoration feature, NOT a completed realistic palace-building system; no palace realism completion claim. Changes are not in an APK yet.

## Detailed palace restoration scene
Replaced the default simple vector garden display with original AI-generated, aligned neglected/restored palace-estate art (compressed WebP, ~0.5 MB combined). Actual six existing tasks reveal reconstructed areas using a fixed-resolution canvas and two shared source textures; final gate/facade step reveals the fully restored illustration. Task IDs, costs, earned-star rules and saves are unchanged. Added enlarged-detail view, subtle fountain ripples and lantern light; reduced-motion/power controls stop ripples. Legacy vector scene is retained only for image/canvas failure fallback. This is illustrated layered 2D restoration, NOT WebGL, a physical 3D building simulator or a completed multi-building economy. Does not change home video or ordinary pieces.
140 unit tests pass; garden browser audit verifies seven distinct renders, ordered builds, reload save, water/lights/zoom and forced image-failure fallback. Home overlap/circular entries, atlas and merged production-board regression audits pass. No APK built for this change.

## Increment: deterministic study replays and local daily journey
- Reuses production `Game`, generated levels, seeded RNG and current journal, not another game engine or backend.
- Records accepted swaps/tool actions, initial helpers and rescue actions for ordinary standard rounds. Excludes bosses, admin-only test mode and custom overrides. Maximum 160 actions, 3 stored rounds per existing journey owner. Storage failures never mutate an economy; no cloud reward proof is produced.
- Viewer in Kingdoms → Journey journal → Watch recorded rounds: next, play, pause, restart, last-3 list and confirmed deletion. Shows all board cells/pieces, obstacle labels, goals/moves and final deterministic fingerprint comparison. This is an instructional step viewer, not cinematic VFX playback. Unsupported/tampered/old data fails safely or shows mismatch.
- Autoplay has one bounded timer, stops when hidden, cleans up on modal removal and checks owner before rendering/action. Replays cannot call Firebase/Supabase economy, write progress or consume inventory.
- Home's existing trophy entrance now opens local daily goals and earned journal titles instead of static level milestones. Uses existing receipt-deduplicated journal result path. Preserves old journal fields and migrates missing daily data to empty. Retains seven UTC days; goals rotate by calendar, never by spend/difficulty or adaptive monetization. Purely local cosmetic goals, not paid or server-verified rewards; device-clock limitations are stated.
- 160 unit tests pass. Real-engine replay tests across all five regions and initial/helper/tool/rescue sequences reproduce identical fingerprints. Browser fixture executes legal engine moves to a terminal outcome then replays it; 64 cells, matching terminal result, no existing player mutation, mobile board bounds and daily modal passed. Existing kingdom/production-board/home audits also passed.
- Full older request remains incomplete: validated Supabase gameplay/progress/reconnect queue, Firebase identity migration and social migration, full companion/artifact systems, region-specific obstacle/music packs, complete downloaded piece/audio overhaul and physical Android 60 FPS validation. No zero-error/full-migration claim.

## Increment: resume local journey rounds
- Wired the pre-existing checkpoint codec into standard local garden/kingdom journey rounds only, not Firebase sessions or Supabase validated progress.
- One local owner-bound round is saved after accepted engine actions (before visual animation), on hidden-page lifecycle and explicit exit. Opening that same local level resumes cells, goals, remaining moves and RNG. Completed rounds clear the checkpoint. Storage failures are disclosed. Device data deletion still deletes it.
- Resume requires the stored level definition to exactly match the current standard generated level, rejects modified/oversized records, and excludes bosses/custom overrides/initial paid helpers. Resumed rounds are not re-recorded as partial replays.
- Removed stale level250 checkpoint restriction: codec now accepts all existing 500 levels, with tests for levels251/301/401/500 and rejects501.
- Browser test `tools/local-round-audit.mjs` performs a real production-board swap, reloads the page, reenters the local level and confirms identical cells, moves and RNG. This is NOT offline reward upload or server verification. Unit tests:161 passing.

## Local companions/relics slice
- Extends the existing journal with a validated `loadout` field; no duplicate wallet/progression database. Three companion appearances unlock from existing wins/mastered-level statistics. Three cosmetic board-frame relics unlock from existing ordered palace restoration stages2/4/6, with no star deduction or currency grant.
- Collection screen is inside the existing Kingdoms header. Equipping rechecks actual local unlock requirements and writes through the owner-bound journal; unknown/locked selections safely fall back. Future result records preserve equipped items.
- In standard local journey gameplay, the selected companion offers one legal tactical suggestion per round, highlighting the production board. No moves, tools, coins, damage or cloud advantages are granted. All three companion variants have the same ability for fairness; differences are cosmetic. Boss/cloud rounds are excluded.
- Reuses the existing `bestMove` helper AI. Fixed its random tie breaker so merely asking for advice no longer consumes production RNG or changes future pieces. State/RNG preservation tested across five regions.
- Companion-use flag persists in the existing local checkpoint, so reload does not reset use. Relic frame is applied to the actual board, not just preview.
- 165 unit tests pass. Browser fixtures (explicitly not naturally earned cloud rewards) verify six collection cards, equip persistence, real board frame, advice without cells/moves/RNG mutations, consumed use after reload, and three viewport sizes. Existing kingdom/local-round audits pass.
- This is the first balanced local companion/relic gameplay slice, not a full upgrade tree, cloud ownership migration or cinematic companion combat system. Full backend migration and earlier outstanding tasks remain open.

## Screenshot-driven home / responsiveness slice
- Home profile now occupies physical top-left (RTL/LTR independent), with existing player avatar/frame, display name and star count. Opens identity overview with explicit current Firebase account / separate new Supabase account choices. The crown account shortcut was removed from side rail; no identities were silently merged.
- Existing round side entries now expose kingdoms, garden, wheel, events, daily tasks, companions and relics. Rail scrolls on shorter screens; content stays clear of primary play controls. Companions and relics have separate titled screens/entrances (three cards each), bounded modal height and internal scrolling.
- Fixed lives text: MAX appears only at maxLives, never for zero with absent timer. Local welcome defaults now500 coins and5 lives; explicit one-time migration applies only to UID-less local players. Signed-in players' balances are NOT raised locally. CONFIG and future Firebase new-player source default are500, with tests; no production Firebase deployment or Supabase balance/default change was performed.
- Added bounded CSS medallion/start-button light sweeps, restrained character breathing and blast illumination. Motion respects reduced-motion/power settings; particles now honor quality budget and hard48-node bound instead of always spawning six. No new reference-game images/assets copied. Ordinary-piece art and full helper-flight/cat animation overhaul remain outstanding, not claimed complete.
- Production board now accepts ONE buffered drag while cascade frames are being presented. Gesture references rendered piece IDs, resolves their new positions after settling and executes only if both survive and remain adjacent. Removed/separated pieces discard the intent instead of swapping unrelated replacements. Special taps supported. This is buffered responsive input, not simultaneous mutation of an unsettled logical engine or multiple stacked moves. Tools still wait for settle.
- Firestore handler no longer throws/logs serialized authInfo/email/UID/path into UI errors. It returns a redacted coded error rendered through existing localized messages. This fixes the screenshot privacy/UI defect; does NOT change deployed Firestore permissions or claim clan backend is repaired.
- 183 unit tests pass, including ID-buffer survival/destruction/adjacency/single-slot cases and error redaction. New real-browser audit verifies top-left identity,500/5 local defaults, independent task/collection screens and a mid-animation pointer gesture accepted/cleared safely. Existing home RTL/LTR4-size, production board, local round resume, replay/daily and collection/equip audits pass. Account audit updated for moved entry; local SDK/form passes, live Supabase HTTP still unreachable from sandbox.
