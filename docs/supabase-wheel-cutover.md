# Supabase cutover: wheel first, not a completed Firebase retirement

## Deployed
Migration 004_wheel was applied to the existing active Arab Kingdom project ntdpplifefktrtqaieio. No other project was touched, no paid service/branch created, no Firebase deletion/export performed.

New wheel UI uses ak_wheel_status + ak_spin_wheel exclusively, with Supabase email-session login. No Firebase callable/import/profile writes remain in the wheel. Server wallet row is locked before feature state, prize selected server-side using the fixed existing weight distribution, every request keyed by (owner UUID, request UUID), conflicting reuse rejected, paid 15-gem debit and reward committed atomically. Free spin is every four hours based on server time; paid spins don't move the free timer. Full-lives prize compensates 120 coins. Added RLS owner-only reads, no direct client writes, authenticated-only RPC grants. Transport uncertainty keeps a UID-bound durable intent for exact retry; confirmed/rolled-back requests clear it. The UI has explicit paid confirmation, server-calibrated cooldown and its own cloud wallet summary.

Wheel currencies/tools are NOT silently merged into the local or Firebase wallet. The Supabase account and starting balances already existed separately before this migration. Existing balances were not reset, copied or guessed. Main home does not show a Firebase-derived ready badge for the newly Supabase-driven wheel.

## Verified
- Live database rollback tests with synthetic identities: free/paid results, exact-once retry, conflicting request mode, free cooldown, correct debit, no forged receipt/direct balance writes, owner receipt isolation, anonymous RPC denial. All fixtures rolled back.
- Unit tests for UID-bound persistent retries, exact request/mode reuse, SQL rejection cleanup, ack validation, single-flight and local-storage failure behavior.
- Browser wheel UI audit with explicitly mocked Supabase RPC responses: result and isolated wallet, paid confirmation, no local/Firebase balance mutation.
- Real browser audio decode/mute/background audits with new downloaded sound files.

Actual email login and spin through public REST on a phone are not verified by management SQL tests. The previous Firebase `internal` cause was not established from production logs; the wheel no longer uses that failing path, rather than claiming the old backend was repaired. Parallel-connection load tests are not included.

## Remaining migration work
1. Export/verify legacy data and map Firebase UID → Supabase UUID using server-verified identities, never matching display names or accepting client balances.
2. Migrate or link auth providers and preserve recovery paths; don't pretend the existing separate Supabase account already owns an old Firebase wallet.
3. Move gameplay result sessions, inventory consumption, progression, rewards/outbox authority and paid commerce/admin flows with idempotency and security tests.
4. Move friends, chat, alliances, ranking/event/reward services and relevant realtime/storage policies.
5. Verify full data counts/balances, device login, offline/reconnect behavior and rollback path before removing Firebase initialization/dependencies/config.

Until those gates pass Firebase remains available for legacy features/data. This slice does not claim 'everything now runs on Supabase'.

## Focused sound correction
Ordinary piece pop now uses downloaded Kenney chip collisions rather than water droplets. Propeller uses downloaded lentikula wind cue plus quiet cloth ending, no false rotor loop. Light ball uses downloaded dedicated charge/release cues, reduced gain and bounded duration with fadeout at truncation; camera clicks/metal plate are removed from those mappings. No procedural synthesis or generation was used. Existing approved menu click, swap, explosion, ice/glass and music files remain. Not a subjective listening guarantee; test in the sound preview's current-game group.
