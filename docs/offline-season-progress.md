# Offline journey / season slice

Primary Play now launches the existing production local journey without requiring login. Local wallet starts with 500 coins; first local completion earns 40 + 10 per star + min(25, moves left). Repeat wins do not mint additional local coins. Local tool purchases use that wallet and a confirmation in the local shop. Paid/cloud store is explicitly separate; neither local coins nor season points are uploaded as trusted server rewards.

Daily gift: 100 local coins, once per device UTC date, device-clock dependent. Local lives are unlimited. Account-specific local saves are retained across reload; changing identity does not merge guest saves into cloud.

Season: monthly device-local 50-tier track, 100 points per tier, 20 + 10 per star once per level per month. No claimable reward economy or final GIF has been added. Cloud event points, reward claims, leaderboard anti-cheat, guest migration, native cold offline boot and full progress synchronization remain unfinished.

`assets/catalogs/cards-source.json` records hashes/lengths for exactly 72 cards from the user's RELICS-OF-THE-KINGDOM repository at pinned commit 13f50340bab154a1c7dd9a7203328efaaa6f83eb. The repository contains two identical 72-card trees (144 paths), not 144 unique cards. One set totals 99,810,739 bytes. This is metadata only: no download/cache gate, pack purchase, reveal video or cloud hosting is implemented yet. Source manifest labels these images as generated; these are the user's supplied cards, not the requested downloaded GIF frames. No GIF frame was downloaded or substituted with pulse animation in this change.

Royal Match reference reviewed: https://dreamgames.helpshift.com/hc/en/3-royal-match/faq/336-what-are-cards/?l=tr describes rarity stars, set collection and silver-card friend trading. https://dreamgames.helpshift.com/hc/az/3-royal-match/faq/3-how-do-i-play-royal-match/ distinguishes renovation stars from coins/boosters. Neither source verifies a universal 20-gem pack price; that would be our design choice, not an attributed Royal Match rule.

Verification: 186 unit tests; offline-primary-audit (warm browser loaded then network disabled, not a native cold-start assertion), local-round-audit, merged-ui-audit, home-layout-audit (four sizes, two languages), game-feel-audit. No live backend, GIF, actual login or physical APK verification performed. No APK produced for this slice.
