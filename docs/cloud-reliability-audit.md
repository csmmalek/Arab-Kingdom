# Cloud reliability audit — December 2026

## User-facing reference

Royal Match's official support documents describe automatic online progress saving, and restoring progress on another device through the same linked account:
- https://dreamgames.helpshift.com/hc/en/3-royal-match/faq/33-how-to-save-my-progress/
- https://dreamgames.helpshift.com/hc/en/3-royal-match/faq/39-how-can-i-transfer-my-game-progress-to-another-device-1593777955/

Those are UX references, not evidence about Dream Games' private backend architecture. This project continues to use its independent Supabase project and trusted replay settlement. No Firebase fallback or migration of old player data was added.

## Bugs addressed

1. A slow getSession/profile request could update identity before its generation was checked. A response belonging to A could overwrite B or resurrect A after sign-out. Session identity is now accepted synchronously from auth events, and *all* asynchronous state application is revision-guarded.
2. Repeated successful profile refreshes emitted login events, which also retriggered outbox processing. Ordinary profile updates no longer announce an account change.
3. Auth callbacks could be subscribed again after initialization failure. Subscription and lifecycle listeners now mount once.
4. Returning online/foreground did not reliably refresh the wallet/profile. Both now trigger bounded refresh; failed signed-in refreshes retry every 30 seconds while visible/online.
5. Profile/shop/collection/rename/wheel requests had no bounded UI wait. A shared abort/deadline wrapper releases busy controls while retaining the same durable transaction ID after uncertainty.
6. A verified round or shop purchase could succeed on the server, then be reported as failed solely because its follow-up profile read failed. Acknowledgement and profile refresh are now separate. Background outbox acknowledgements also trigger a fresh profile fetch.
7. Community requests used a shared auth token that could change during asynchronous dispatch. Their bearer is now pinned to the captured owner, and changed-account responses are not returned to the previous screen. Verified replay sends also explicitly pin their owner's session token.
8. Commerce/rename acknowledgements lacked the final account check already present in cards/wheel services. They now retain the original owner's intent instead of applying an acknowledgement to a newly selected account.
9. An outbox submission joining an already-running flush could be absent from that flush's original snapshot and wait for a background timer despite connectivity. Untouched new items are flushed immediately after the current pass. Reusing a request ID with a different payload now raises a conflict.
10. Sync history read `payload.level` for verified rounds even though their level is inside the replay, producing an undefined level. It now reads the replay fallback. The status dialog also distinguishes refreshing / stale confirmed snapshot / network availability and refreshes profile on manual retry.
11. Each refresh revalidated the user and initialized an already initialized player. Existing same-owner profiles no longer repeat that initialization handshake on every wallet refresh.

## Validation

- 227 unit tests passing: new regressions cover stale signout/getSession/profile races, latest-wallet-wins, same-owner offline snapshots/recovery, pinned-owner RPCs, post-ack account changes, outbox enqueue/flush races and bounded/aborted requests.
- Real Chromium with mocked Supabase transport: profile editor, verified downloaded-art cache gate, pack debit UI, alliance creation, friend request, admin GUI/mobile bounds, round start, acknowledged replay settlement followed by a simulated profile HTTP 503, refresh recovery, offline/online recovery, and signout clearing identity. The acknowledged receipt remains confirmed and is not sent twice. This is deliberately **not** represented as a live multi-user Android test.
- Live Supabase Auth/REST/database health: all healthy.
- Live SQL rollback test: first daily chest +100 coins, same-day retry duplicate/no second credit; developer access request deduplicates and remains unreadable to regular players; banning a player after round start blocks even service-role settlement. All synthetic users/claims/requests/rounds rolled back. No actual player balances or admin assignments modified.
- Earlier deployed verifier live HTTP win/duplicate/tampered-replay checks remain documented in `supabase-runtime-cutover.md`; this audit did not recreate temporary login credentials.

## Boundaries still requiring work / physical verification

This patch does not claim to match Royal Match feature-for-feature. Local garden/companion/journal backups still use the explicit save/restore UI and revision conflict checks; they are not yet automatic cross-device merging. Verified cloud progression/wallet settlement is automatic. Offline local results remain separate from trusted paid rewards. Google OAuth configuration, delivery of real confirmation/recovery email, native deep links, and physical Android account-switch/reconnect behavior are not certified by browser mocks. No new APK was built as part of this audit.
