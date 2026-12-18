# Offline save / reconnect outbox — implemented scope

Existing journal, garden, loadout and local-round checkpoint remain device-local and owner-bound. This increment adds a persistent Firebase operation outbox rather than uploading an untrusted client wallet.

## Implemented
- Daily-gift claim attempts are written locally BEFORE contacting the server. Repeated taps on the same UTC day reuse the first request ID, including after app restart.
- Existing `recordLevelResult` submissions are persisted with their original server-issued session ID, request ID and result fields. Server session validation and expiry are not bypassed. A result without an issued session is not presented as a valid cloud result.
- Automatic retry at reconnect, Firebase auth restoration and visible-app resume; bounded one-minute retries while pending. One concurrent flush; no tight loop on `functions/internal`. Background/hidden/offline timers are stopped. Requests only send for the authenticated owning Firebase UID.
- Unknown network/server outcomes stay pending with the same ID. Validation/permission/session failures are retained as rejected records, not silently deleted or credited. Old UTC-day daily requests expire locally instead of accidentally claiming a later day's reward.
- No optimistic coins, gems, lives or inventory. Confirmed responses drop historical wallet/profile snapshots, because a replayed idempotency receipt may predate newer spending. Balances continue to come from the existing live Firebase profile listener.
- Daily-gift dialog includes synchronization-status screen: pending/confirmed/rejected counts, last20 operations, manual sync. Copy clearly distinguishes saved request from confirmed reward and lists non-uploaded local progress. No automatic cash purchases, top-ups, chat or social action queue.
- Storage failures prevent new request sends; malformed queues are retained and surfaced, not reset. Queue bounded to100 records, retaining pending operations and a recent confirmation/rejection trail. Device-data deletion removes unsent operations; users are told not to clear it.

## Verification / limits
- 179 unit tests pass. Tests cover persisted offline intent/reload, semantic day deduplication, stable IDs, transient vs terminal failures, owner/day isolation, storage failure, required server session and concurrent flush prevention. These use an injected sender, not a fake backend shipped in the app.
- Production local-round browser swap/reload still retains exact cells/moves/RNG; Firebase lobby/production board and home responsive audits pass.
- Screenshot's `internal` error is a server-side/transport failure; retry does NOT repair an undeployed or failing Firebase function. This change retains the user's request instead of losing it on an error. No production Firebase function was deployed or fixed by this slice.
- A Firebase session must have initialized to enqueue authenticated cloud intents. Fresh offline startup remains limited by the existing Firebase CDN/session initialization; local kingdom gameplay/save is independent. Signed-out guest cloud migration is not implemented.
- Journal/building/companions/replays are still NOT uploaded. Blind local wallet upload is deliberately unsupported. Full validated offline campaign/reward upload (including offline-started rounds without server-issued sessions), cloud backup/conflict handling and Supabase migration remain outstanding. Do not describe this slice as all progress synchronized.
