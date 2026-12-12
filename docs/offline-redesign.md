# Requested offline-first redesign — implementation tracker

## Implemented this pass
- Home uses the same muted castle video as other screens, preserving background pause/resume.
- Static full-screen castle/snow layers removed from home rendering.
- No panel background behind the stationary king.

## Outstanding (not shipped)
- Actual gameplay helper effects must match approved preview (separate rotor/body, combinations).
- Replace ordinary pieces with more attractive downloaded, licensed assets. No generated art.
- Source licensed realistic audio; replace synthetic effects, not the approved music.
- Redesign home typography, detail, hierarchy, responsive overlap handling and icons (heart must be a heart).
- Redesign wheel icon, wheel effects, tick/reward audio.
- Implement daily tasks with date/claim persistence and explicit reward ledger.
- Implement offline gameplay/local wallet and local-currency purchases without requiring sign-in.
- Keep real-money top-ups server-reviewed, never locally credit paid gems.
- Preserve real login; keep guest and signed-in data isolated.
- Persist pending gameplay operations before network calls; replay on reconnect only against an authenticated server validation endpoint with idempotency and conflict handling. Never upload local balances as authoritative profiles.
- Existing Firebase deployment blocker remains. Do not label queued operations synced before server acknowledgement.
- Verify APK signature with apksigner before publication; previous phone error reported v2 digest mismatch. Root cause not yet established.
