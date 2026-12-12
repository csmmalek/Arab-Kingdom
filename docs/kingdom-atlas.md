# Kingdom atlas and journey journal

## Implemented
- Five regions partition the existing 500 campaign levels into contiguous ranges of 100. No new generator, duplicate engine or campaign retuning.
- Original layered SVG environments for frozen peaks, desert oasis/palms, forest canopy/bridge, volcanic lava and dark moon/star architecture. Shared royal style, different regional motifs and palettes; four decorative motes with reduced-motion support.
- The atlas opens from the actual home screen. Region cards show completed/total; each region has 100 level buttons. Locked regions can be visually explored without playing locked stages.
- First missing completed level is the local frontier. Sparse wins cannot skip a missing prerequisite. Replays of completed levels remain available. All 500 complete keeps level 500 replayable.
- Play enters the existing production game view through its explicitly local garden route. Region environment is used behind the board on this local route only. Existing online campaign, backend calls and progression are not replaced.
- Device-only journal records wins immediately; losses only on leaving the failed round, allowing a continued round to become one victory rather than an extra defeat. Abandoned unfinished boards are not counted as completed rounds. Best stars and remaining moves are retained per level.
- Four local achievements are derived from completed-round statistics: first victory, ten victories, five distinct three-star levels, fifty completed rounds. These are badges, not currency, purchases or cloud rewards.
- Owner identity is captured at round start. Garden star and journal result cannot be accidentally reassigned to a different account at the end of a round. Journal has a separate owner-scoped key and recent-result deduplication.

## Persistence
- Existing garden save remains the source of first-win map completion and building stars. Schema and six garden tasks unchanged.
- Journal key: `arab-kingdom-journal-v1:<uid-or-guest-id>`.
- Version 1 holds at most 500 level records and 256 recent result IDs; no unlimited event history or replay recording. Replay protection here is local UX, NOT anti-cheat.
- No retrospective estimates for old stars, attempts or wins: map reads existing first-win records, journal explicitly starts counting after its addition.
- Storage errors produce a user-visible notice. Clearing application data deletes local state. Signing in does not silently merge guest records or upload balances.

## Tests
- 130 unit tests pass, including five new region/journal validation, partition, locking, deduplication, bests and storage-bounds cases.
- `node tools/kingdoms-audit.mjs`: actual home entry; five cards; level locks; real pointer-swap on production board; existing result debug fixture for win persistence (not a claim of naturally solving a board); reload; earned badge; owner isolation; Arabic/English; mobile dialog bounds.
- Existing merged UI, garden six-build/reload, chat mobile and production helper audits pass.

## Not implemented by this feature
Bosses, region-specific level obstacles, separate music/ambient libraries, companions/artifacts, daily rewards, replay capture, offline wallet purchases and verified cloud synchronization. Regional descriptions do not claim these are available. No backend permissions, payment logic, multiplayer, notifications or alliance events changed.
