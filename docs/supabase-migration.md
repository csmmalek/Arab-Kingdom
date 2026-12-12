# Supabase migration — first deployed slice

## Target and changes actually deployed
- New isolated project: `ntdpplifefktrtqaieio`, eu-west-1, requested free plan. No old Supabase or Firebase project modified.
- Applied `supabase/migrations/001_accounts.sql` through the connected Supabase migration tool (`arab_kingdom_accounts`).
- Tables: `ak_profiles`, `ak_wallets`; RLS enabled, own-row SELECT only for authenticated users, no anonymous access and no authenticated direct writes.
- Authenticated SQL RPCs: `ak_init_player`, `ak_update_cosmetics`. Both pin empty search_path, derive identity from auth.uid(), validate inputs, and are denied to PUBLIC/anon. No user-supplied UID or balance parameter.
- Initialization is idempotent, creates one new-project welcome wallet (2000 coins, 50 gems, 5 lives, campaign level 1) and does not overwrite subsequent balances. These values are server-created, not copied from local/Firebase balances. Cosmetics RPC cannot change wallet fields.
- Created a publishable browser API key. No service-role key, database password or admin credential is in the repository or client.

## Actual client integration
- Home has a fourth circular entry, `حساب جديد` / `New account`, opening `supabase-account.js`.
- Official Supabase JS SDK 2.89.0 bundled locally (no SDK CDN requirement); separate local session storage key, refresh-token handling via official SDK, URL-session detection disabled.
- Email/password signup, email-confirmation-needed state, signin, session restoration, real RPC profile initialization, cosmetic name update and logout are implemented.
- Interface explicitly states that this is a separate new account and that purchases, chat and progress synchronization are NOT migrated.
- A failed profile load exposes retry and clearing the new local auth session, not an inaccessible trapped session. Errors do not display raw SQL/server/credential details. Closing a modal invalidates late UI updates.
- No Firebase API or existing account interface has been silently replaced. New Supabase session does not overwrite Firebase or guest progress/wallets. Local journeys remain separate until an explicit identity/progress migration is implemented.

## Verification
- On the real new database, ran `supabase/security-check.sql` in a rolled-back transaction with synthetic fixture identities, impersonating PostgreSQL authenticated/anonymous roles. Passed owner isolation, direct balance-write denial, cosmetics-only update and unauthenticated RPC denial. This is a database authorization test, NOT two real email logins.
- After rollback, real project queried: zero profile rows, zero wallet rows, RLS enabled on both tables. No fake players retained.
- 143 local unit tests pass (including new static SQL/client configuration/error-disclosure checks).
- Browser audit loads the local SDK, shows email/password form, tests required-field validation, and verifies no existing Firebase wallet mutation. Home circles/layout and old merged board/atlas audits pass.
- Direct anonymous HTTP probe from the sandbox browser was unreachable. Therefore no real Supabase email signup/signin, email delivery, or end-to-end REST request success is claimed. Connected management/database API is available; browser data-plane reachability must be checked on the actual device/network.

## Still required before a full cutover
1. Verify real email signup/confirmation/login on the user's device and set supported web/native redirect URLs before adding password-reset/OAuth flows.
2. Port server-authoritative gameplay sessions/result validation, inventory spending, idempotent purchases, wheel, top-up review and abuse limits; do not trust local balances or replay client rewards.
3. Port private social/chat/alliance APIs with tested authorization and realtime privacy; leave existing implementations intact until replacements pass tests.
4. Implement owner-aware pending local operation queue and validated server acknowledgement, not blind wallet upload. Decide explicit guest/account/old-account conflict handling.
5. Test two real accounts, privacy, concurrent/idempotent economy operations and real Android connectivity. Then switch the main provider deliberately and build/sign a new APK.

No new APK built in this slice. No claim of complete migration or working cloud synchronization.

## Second deployed slice — atomic commerce
- Applied `002_commerce.sql` as `arab_kingdom_atomic_commerce` on the same new project. Adds owner-only inventory/receipts, authenticated-read-only catalog, and authenticated `ak_shop_state` / `ak_purchase` SQL RPCs.
- 13 server-priced items: all six existing coin conversions, four tools, three existing fixed-reward chests. Seed data generated from the existing commerce/pricing definitions and checked by tests. No cash top-up, order delivery or paid-gem approval feature added.
- Purchase transaction locks the owner's wallet, checks a (uid, UUID request ID) receipt before applying new changes, rejects the same ID for a different item, checks server costs/funds and enforces 500 ms successful-purchase spacing. Wallet, inventory and receipt writes are atomic. Replay returns the original receipt but never an old wallet snapshot to overwrite newer balances.
- New-account panel now links to its own Supabase shop. It does not replace the Firebase store. Balances/inventory/catalog are read from the real SDK/RPCs. Spending requires confirmation. A pending operation blocks new purchases and offers reconfirmation using the SAME persisted ID. No optimistic rewards or balance mutation.
- Intent is written before sending the purchase; unknown/transport outcomes remain pending across reload. Definitive SQL rejection clears it. Storage failure prevents sending a new operation. Account changes close the shop and prevent cross-account response rendering. There is deliberately no automatic background purchase replay.
- Clients cannot change catalog prices. Future catalog repricing must account for consent on outstanding intents (prefer versioned item IDs/quote checking before any price updates).
- Tools are saved on the server but consumption in production Supabase gameplay has NOT been linked yet. The shop explicitly discloses this. Local campaign progress upload, wheel/social/clan migration remain outstanding.

### Commerce verification
- Real Postgres role/RLS/RPC tests in `supabase/commerce-security-check.sql` passed: exchange, tool purchase, duplicate retry, same-ID/different-item rejection, insufficient-funds rollback, rate limit, owner isolation, direct inventory write/forged receipt denial and anonymous access denial. A separate real-database chest transaction verified reward application exactly once.
- Both tests used synthetic fixture identities inside transactions that were rolled back. Post-test query returned 13 catalog items, zero permanent profiles, zero permanent receipts, and RLS enabled on all five tables. No fabricated players retained.
- 149 unit tests pass. Client service tests use isolated mocks to exercise request persistence across reload, pending conflicts, storage failure, invalid acknowledgements, changed accounts and in-flight deduplication; those mocks are not an application backend mode.
- Browser account form/SDK, circular home layout, old Firebase lobby/production board, and kingdom atlas regressions pass. Direct browser data-plane probe is still unreachable from this sandbox; no successful real email login or browser/phone purchase is claimed. Parallel-connection load/concurrency testing is not performed (transactional row-lock design is present).
- No new APK built for this slice; existing APKs do not contain this Supabase shop.
