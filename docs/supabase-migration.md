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
