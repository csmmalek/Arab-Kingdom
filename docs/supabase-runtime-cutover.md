# Supabase runtime cutover — December 2026

## Runtime, not data migration

The APK entry graph now uses Supabase exclusively. `tools/prepare-web.mjs` packages only reachable ES modules (including lazy imports), assets and licenses. The old Firebase SDK/configuration, REST auth, Firestore transport and Netlify events transport are not included. Historical backend source/tests remain in the repository for reference, not as an active fallback. No old user data was imported, no Supabase/Firebase projects were deleted, and unrelated projects were untouched.

## Implemented

- One account/profile entry: seven-digit ID, five avatar choices, bio, card-based rename, password change, sign-out, server wallet/inventory, account backup and restore. Native email verification/recovery callback: `com.arabkingdom.game://auth`, allowlisted in Supabase, handled by Capacitor App. Signup/recovery explicitly request this redirect.
- Friends: discovery by name/ID, request/accept/decline/cancel/remove, block/unblock. Private messages require accepted friendship. Chat polling is visibility-aware and stops when the chat is unmounted; messages are authorized on every read/send. Stickers retain existing friendly art; no chat heart gifting.
- Alliances: create/open or approval-based join, membership lists, leader settings, transfer, kick, elder promotion/demotion, leave, help requests and once-per-helper heart contributions.
- 72 actual card images from the user's source repository, hash-verified originals and optimized packaged WebP copies. All art must load before the album/pack UI opens. 12 sets of six, three rarities, one/five-card packs, disclosed odds/prices, duplicate stars, server-validated set rewards, persisted retry IDs.
- Free 50-tier monthly cloud season, claim-once rewards, inventory tools and final cosmetic entitlement. Weekly/monthly alliance scores/chests use verified victories, require contribution and cannot be reclaimed by changing alliances.
- Supabase shop/wheel retained. Manual top-up requests use server-owned pack prices and require actual payment verification by an authorized admin. Daily cloud chest is UTC-based and idempotent. Local currency never becomes paid credit.
- Graphical cloud admin: reports, moderation, public chat/alliance switches, support WhatsApp, player search/bans, audited/idempotent balance adjustments, product prices/availability, manual top-up review. Local developer tools tune moves/palette, prices, and test levels without rewards.
- Finite offline hearts and server-owned online hearts, 25-minute regeneration. Online round-start requests are durable/idempotent. Resuming a saved local round does not debit another heart.
- Local backup includes journal/companions/relic selections/garden; restoration is owner-bound and validated. Cloud revision compare-and-swap prevents overwriting a backup changed by another device. Backups are not reward proofs.

## Trusted game results

Migrations 008–012 and `verify-round` implement server-issued seeds and sessions, owner binding, deterministic replay verification and service-role-only settlement. The verifier disallows injected starting helpers and rescue moves, recomputes wins/stars/moves and counts tools from actual replay actions. Settlement atomically spends inventory and grants first-win coins, best-star deltas, progression, season/alliance points. Repeated session settlement cannot pay twice. Bans apply to starts, economy operations and settlement.

The verifier is built from this repository's engine with `node tools/build-verifier.mjs`. A gzip-embedded bundle keeps the private source self-contained; SHA-256 is checked on function startup. Current verifier source hash: `c839f4e2c76d6118108b3d684290d8f2a2484db9173dccaaf97cc3a34f6e2296`. Supabase function uses `verify_jwt=false` only because it verifies the supplied bearer token explicitly through Supabase Auth; service-role authority stays exclusively in the function environment.

Offline rounds and edited/developer rounds remain fully playable but are not uploaded as trusted paid rewards. Their journey can be backed up separately. Cloud rounds use account inventory; local rounds use local inventory. Next cloud level waits for settlement confirmation rather than silently becoming an unranked round.

## Validation actually run

- 210 passing unit tests, including replay verification/tamper checks, purchase recovery and runtime dependency/asset gates.
- Live rollback database security test (`supabase/community-security-check.sql`): profiles, card debit/deduplication, unearned reward denial, backup conflicts, friendship/private chat/blocking, alliance approval, idempotent top-up approval, round start/hearts, service-role settlement, weekly scoring, no anonymous access/direct wallet writes/self-admin/forged settlements. A PL/pgSQL variable ambiguity found by this test was fixed in migration 010.
- Live HTTPS end-to-end probe: synthetic authenticated account, server-seeded level 1, ten actual legal swaps, verified victory: **HTTP 200, 3 stars, 90 coins, 50 season points**. Retry: **HTTP 200, duplicate=true**, wallet still 2090 coins/3 stars/level 2. Tampered replay for another session: **HTTP 400 ROUND_REJECTED**. Synthetic user/profile/rounds and temporary test credentials/HTTP token responses were removed afterward.
- Real-browser UI contract audit with mocked Supabase responses: profile editing, all 72 image loads, pack confirmation, create alliance, add friend, admin controls and online round start. This is not represented as a live multi-user browser test.
- Home layout in Arabic/English at four mobile sizes; small-device dialog bounds/scroll/no literal null; immediate gameplay pointer input during active falls; Supabase wheel confirmation/isolation audit.

## External setup / unverified boundaries

- No developer account is assigned automatically. There are currently zero authorized admins. After the owner creates/signs into the intended account, the graphical admin dialog can submit **Request developer access**; that exact account must then be authorized through trusted project management. Never grant the first registrant admin or embed a secret admin code in the APK.
- Supabase email verification remains enabled. Default Supabase SMTP limitations still apply; production email delivery/custom SMTP is not configured or claimed tested. Native deep-link behavior needs a real Android/email-app check. Google OAuth is disabled in the Supabase project and is not advertised as working.
- Rewarded ads require a real provider/server verification and are explicitly unavailable, not simulated.
- Earned season/album cosmetics are implemented, but a downloaded animated GIF frame asset has not been sourced/licensed. The crown/border shown is **not** claimed to satisfy that separate GIF requirement.
- Cloud/local gardens remain separate from paid balances. Native push, payments via an actual payment processor and cooperative shared-board multiplayer are not introduced by this cutover.
- APK is debug, uses the established cached signing identity where available, and is not certified as a production release. Device upgrade/offline cold start/audio/deep links require physical testing.
