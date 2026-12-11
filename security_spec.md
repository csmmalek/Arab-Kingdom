# Arab Kingdom — Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants
1. **Server-Authoritative Economy**: No client SDK may directly write or modify `coins`, `gems`, `frames`, `boosters`, `helpers`, `lives`, `level`, `stars`, `lastWheelAt`, `wheelSpins`, `lastDailyGiftDay`, `banned`, `banUntil`, `banReason`, `clanId`, or `clanRole` on `users/{uid}`. All economy mutations execute inside Cloud Functions using Firestore transactions and `idempotency/{uid}_{requestId}` deduplication.
2. **PII Isolation**:
   - `users/{uid}` contains zero PII (`email`, `phone`).
   - `users/{uid}/private/info` is readable/writable only by owner (`uid == request.auth.uid`) or verified admin.
   - `gem_orders/{orderId}` contains `phone` and is readable (`get` and `list`) **only** when `resource.data.uid == request.auth.uid` or `isAdmin()`.
3. **Message Privacy**:
   - `dm_threads/{threadId}` and `dm_threads/{threadId}/messages/{messageId}` are readable **only** by the two participants listed in `dm_threads/{threadId}.participants`.
   - `clans/{clanId}/messages/{messageId}` and `clans/{clanId}/help_requests/{helpId}` are readable **only** by current members of `{clanId}` (verified via `exists(/databases/$(database)/documents/clans/$(clanId)/members/$(request.auth.uid))`).
4. **Friend & Block Integrity**:
   - `friend_requests/{requestId}` is readable only by `fromUid`, `toUid`, or `isAdmin()`.
   - `users/{uid}/friends/{friendUid}` and `users/{uid}/blocks/{blockedUid}` are readable only by `uid` (or `isAdmin()`).
5. **Admin Trust**:
   - `isAdmin()` checks `request.auth.token.email_verified == true && exists(/databases/$(database)/documents/admins/$(request.auth.uid))`.
   - Clients can never write to `admins/{uid}`, `transactions/{txId}`, `idempotency/{key}`, `gem_orders/{orderId}`, `clans/{clanId}`, `global_chat/{messageId}`, or `dm_threads/{threadId}`.
6. **Reports Isolation**:
   - `reports/{reportId}` is readable only by `reporterUid == request.auth.uid` or `isAdmin()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Credit Coins/Gems**: User A writes `{ "coins": 999999, "gems": 999999 }` to `/users/{uidA}` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Profile Update**: User A updates `/users/{uidA}` with `{ "name": "King", "isAdmin": true, "updatedAt": <serverTime> }` -> `PERMISSION_DENIED`.
3. **Equip Unowned Frame**: User A updates `/users/{uidA}` with `{ "frame": "royal_amethyst" }` when `"royal_amethyst"` is not in `resource.data.frames` -> `PERMISSION_DENIED`.
4. **Cross-User Profile Tampering**: User A updates `/users/{uidB}` `{ "name": "Hacked" }` -> `PERMISSION_DENIED`.
5. **Private PII Snooping**: User A reads `/users/{uidB}/private/info` -> `PERMISSION_DENIED`.
6. **Gem Order Phone Harvesting (Get/List)**: User A gets `/gem_orders/{orderB}` or lists `/gem_orders` without `where('uid', '==', uidA)` -> `PERMISSION_DENIED`.
7. **Self-Approve Gem Order**: User A updates `/gem_orders/{orderA}` `{ "status": "approved" }` -> `PERMISSION_DENIED`.
8. **Private DM Eavesdropping**: User C reads or lists `/dm_threads/{uidA_uidB}/messages` -> `PERMISSION_DENIED`.
9. **Non-Member Clan Chat Snooping**: User C (not in `C-1`) reads `/clans/C-1/messages` -> `PERMISSION_DENIED`.
10. **Forged Transaction Ledger**: User A creates `/transactions/tx1` `{ "uid": uidA, "deltaGems": 5000 }` -> `PERMISSION_DENIED`.
11. **Admin Privilege Escalation**: User A creates `/admins/{uidA}` `{ "role": "admin" }` -> `PERMISSION_DENIED`.
12. **Report Snooping / Unverified Admin Spoof**: User C reads `/reports/{reportA}`, or admin action with `email_verified: false` attempts admin read/write -> `PERMISSION_DENIED`.
