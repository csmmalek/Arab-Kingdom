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
