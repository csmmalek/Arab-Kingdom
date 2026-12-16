# Arab Kingdom — Audit of APK-68 baseline

Audit date: 2026-12-17
Baseline: `main` at `a638ac70ac1403be0e9d7a9760728a6be1a8c06b`
Working branch: `rebuild/audit-68`

## Scope and honesty

This is a source-level audit of the repository and release baseline. The APK has not yet been executed on a physical Android device in this environment. Findings below distinguish verified source behavior from runtime hypotheses. No production data, credentials, or deployment settings were changed.

## Verified findings

### P0 — Guest/offline play is blocked by the current UI flow
- `preGame()` in `js/ui/screens.js` immediately calls `requireFbSignIn()`.
- `play()` also blocks non-test play unless Firebase is configured and a user is signed in.
- Firebase anonymous auth exists in `js/firebase/auth.js`, but it is not the same as true offline guest play: it still requires configured Firebase and connectivity for server-authoritative level sessions/results.
- This conflicts with the requested flow: allow offline play first; invite the player to create/link an account to back up and use online-only features.

### P0 — Multiple backend paths need a single documented source of truth
- Core profile/economy/social/chat functions are Firebase callable functions in `functions/index.js`.
- Clan event APIs are separately hosted in Netlify Functions and use Netlify Blobs.
- A Cloudflare Worker also exists under `backend/worker.js`, while some README material documents it as the primary API.
- Firebase config is loaded from `firebase-applet-config.json`; `js/firebase/client.js` uses Firebase Functions in `europe-west2`.
- This split is a major source of configuration drift and must be mapped before changing backend behavior. Do not migrate or delete a provider until all active call sites, deployed endpoints, and data stores are identified.

### P1 — Audio mapping is not semantically coherent
- `js/config/sounds.js` maps match to a water droplet, rocket to a camera flash, blast to a door bump, and loss to a computer error.
- The sound manager uses external CDN assets and may clone HTMLAudio elements for overlapping playback.
- These mappings plausibly explain the reported mismatch and harsh combo sound. A reviewed sound-event matrix and proper layered mix are needed; do not simply increase pitch or volume.
- Combo playback call sites and external asset licenses must be checked before replacing assets. Cache approved assets locally for reliable offline playback.

### P1 — King/trees are embedded in more than one place
- `index.html` loading screen references `assets/hud_elements/king.webp`.
- `css/style.css` applies a persistent pseudo-element with `balustrade.webp` and `tree.webp` to every screen.
- The loading hero and decorative background must be removed/replaced in the visual redesign, not only hidden on the home screen.

### P1 — Social features are real server functions, but depend on deployment/configuration
- Friend requests, accept/reject/cancel, friend lists, chat, hearts, and moderation have Firebase client and Cloud Functions implementations.
- `functions/index.js` exports the social/chat functions and `functions/src/social.js` performs transactional request handling.
- The UI chat currently refuses access when Firebase is unconfigured or the player is not authenticated. This is acceptable for online chat, but the rest of the game should remain playable offline.
- Reported friend/chat failures cannot be conclusively diagnosed from source alone; check Firebase project, deployed Functions, Firestore indexes/rules, auth state, and function error logs.

### P1 — Economy and purchase status need clearer UX and verified live refresh
- Server-authoritative economy functions and real-time own-profile subscription exist in `js/firebase/client.js`.
- Manual gem orders are not an integrated payment gateway; `functions/src/orders.js` creates pending orders and admin review is responsible for approval.
- The UI should show explicit pending/approved/rejected states and update balances from the authoritative profile snapshot after approval. Do not display a success balance before the server confirms it.

### P1 — The game already has a substantial core; preserve it
- A dedicated Match-3 engine, level generation, blocker definitions, board timing, special pieces, and tests exist.
- `tests/engine.test.mjs` validates all 500 generated levels and blocker/special-piece behaviors.
- `tests/royal_parity.test.mjs` covers concurrent cascade interactions and special-piece combinations.
- Improve rendering and feel without casually rewriting proven engine rules or invalidating level balance.

### P2 — Settings and visual presentation are over-configured / inconsistent with the requested minimal UX
- Settings currently expose quality, animation, FPS, theme, contrast, power saving, notifications, audio, vibration, language, cloud account, support, and manual sync.
- `css/style.css` uses a fixed 480px portrait app shell and a winter/royal visual language.
- Reassess every setting against real user value; hide advanced performance controls behind sensible automatic defaults where possible.

### P2 — Developer dashboard is not yet a full game operations console
- `js/ui/admin.js` provides cloud order/report/player-oriented administrative surfaces.
- It does not yet demonstrate complete GUI management for all game content, level tuning, event scheduling, feature flags, economy catalog, player support, and audit history.
- Any expansion must be backed by authenticated server-side admin authorization and audit logs; client-side visibility is not security.

## Rebuild direction

1. Keep this branch isolated; do not commit to `main` or overwrite APK-68.
2. Run the existing Node test suite and emulator/security tests before code changes; record failures.
3. Produce an architecture map of active services, callable functions, Netlify event endpoints, Firestore collections, and client call sites.
4. Implement offline-first guest progression with safe local persistence and explicit account-link/cloud-backup flow. Never grant paid currency or online rewards locally.
5. Redesign the visual system around a cohesive polished Match-3 identity: board clarity, piece readability, responsive touch feedback, special-piece choreography, restrained particles, meaningful transitions, and high-quality victory/defeat presentation.
6. Replace mismatched SFX with a coherent licensed sound set; locally bundle approved files and mix combo layers with caps/cooldowns to avoid harsh repetition.
7. Repair social UX and live profile/wallet refresh using the existing Firebase backend where valid; fix deployment/index/config defects based on observed errors.
8. Consolidate backend documentation and remove obsolete/conflicting deployment guidance only after confirming the deployed production services.
9. Upgrade the admin GUI with server-authorized controls and auditable actions.
10. Run tests, build the Android APK, inspect the built package, and request device testing for touch, audio, offline mode, lifecycle, and synchronization.

## Acceptance criteria

- Player can start and progress through offline levels without account creation or network access.
- Guest progress survives app restarts and can be linked to an account without loss or duplication.
- Online-only actions clearly require connectivity; failed calls do not freeze the board or falsely claim success.
- Wallet updates only after server confirmation and live profile refresh.
- Friend requests and heart requests have visible pending/sent/received/accepted states and recoverable errors.
- SFX are appropriate to the action, not irritating during cascades, and work offline after first installation.
- King art and unwanted tree/balustrade decoration are absent from the redesigned UI.
- All interactive controls have real actions and touch feedback.
- Existing engine/security/economy tests pass; new tests cover offline progression, account linking, sync recovery, and duplicate requests.
- A release build is produced and smoke-tested; no claim of device-level validation without an actual device run.


## First isolated UI changes already applied on this branch

- Removed the king image from the initial loading screen in `index.html`.
- Removed the global pseudo-element that placed the tree and balustrade artwork across every screen in `css/style.css`.
- These are intentionally narrow visual corrections, not a complete redesign. The original `main` branch and APK-68 release remain unchanged.
- Runtime verification is still pending.
