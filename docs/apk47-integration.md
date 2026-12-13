# APK47 gameplay/audio integration

Integrates the incremental action/cascade concepts and combo handling from external main a638ac7 into the session branch, not a wholesale file replacement. Preserves the existing local journal/wallet/season, checkpoints, deterministic replay, guardian encounters, social/account scaffolding, native Google configuration and APK signing pipeline.

Changes:
- Ordinary TNT is now 5x5, explicitly accepted by the user after the earlier 3x3 requirement. Powder remains 3x3, existing two-special combos retained.
- Matching ordinary+special swaps can create a new helper before activating the old special; keep set protects the newly formed helper.
- beginAction/beginBooster/stepCascade separate model steps. Real pointer input in stable regions immediately swaps model pieces while other rendered pieces continue falling. Busy/falling targets are rejected, never queued for later.
- Independent swap readiness cannot shorten the gravity/cascade deadline of existing visual falls (monotonic clock barrier). Global visual effects/clear presentations and legacy multi-frame end-of-turn batches still temporarily reject input. This is NOT a claim of unrestricted interaction with moving pieces or fully independent column physics.
- Fresh damage context for a new independent action after a published wave fixes the accepted-second-hammer/no-damage reproduction.
- Checkpoints preserve bounded, validated pending cascade state, including hit/keep sets. Replays record incremental actions/steps; existing synchronous replay API still supported. Replay cap remains 160 actions; long incremental rounds can exceed it and are omitted rather than falsely verified.
- Existing piece art, tool FX, powder effect metadata and boss behavior retained. Falling movement metadata feeds per-piece travel duration/locks.
- Includes downloaded external SFX, fixed music level (no effects ducking), four bundled shuffled gameplay tracks, unchanged lobby music and visible music credits.
- Includes actual animated victory screen and external victory fanfare. Other SFX alternatives remain audition-only pending listening approval.

Validation: 198 unit tests, game-feel-audit actual mid-fall pointer/model mutation with no queue and unique settled IDs, local-round, replay-daily, home-layout RTL/LTR four sizes, merged-ui, expedition, helper-production, victory, audio, music-playlist and offline-primary browser audits. Tests do not establish zero bugs or physical phone performance; actual device login/install remains unverified.

Not completed by this build: cloud card download gate/packs/reveal video, final GIF season reward, full guest-to-cloud migration, new cloud events/rankings/prizes and social backend deployment/repair. The existing 50-tier season is a local points track, not a completed cloud reward pass. No newly downloaded GIF frame is included. Do not label these as delivered.

## Build result

Built source aa34adb8d80349ecddfb731979b70b2c8dd0da61. GitHub Actions run 49102270547 succeeded, including unit/emulator/security tests, cached debug identity restore, build, APK signature verification and release upload. APK47 asset size: 34,600,640 bytes. Download: https://github.com/csmmalek/Arab-Kingdom/releases/download/apk-47/Arab-Kingdom.apk . SHA-256 and signature reports are attached to the same release. This workspace did not independently download/recompute the published APK checksum; integrity checks ran in CI.
