# Administration access and gameplay FX cost

## Access diagnosis and repair

Live database inspection found zero approved administrators and one access request. No account was promoted: the owner must identify the intended in-game account by player ID before a server-side grant. An installed APK, a local flag, or a request button is not proof of ownership.

The live `ak_community` wrapper contained an escaped JSON string for `requestAdmin`. Migration 017 replaces that malformed literal with `jsonb_build_object('status','pending')`, without changing authorization. It is safe to apply to the unbroken source definition too (no-op). A live transactional test returned pending and verified that `adminState` still rejects a non-admin; all test writes rolled back.

The admin UI now distinguishes an unapproved account from an actual transport failure, only offers an access request for an explicit admin denial, displays request errors instead of swallowing them, prevents double-click submissions and retains pending feedback. A previously approved account still opens the admin controls directly after successful server authorization. Signed-out users get a sign-in message.

## Performance changes

- Hero FX size is cached; ResizeObserver updates it without a forced layout query for each effect emission. Fallback reads are limited to initial/invalidated dimensions.
- Canvas effect rendering respects 30/60 FPS preference; effect ages remain based on real elapsed time. Game action timing and the cascade/input engine are unchanged.
- Canvas resolution and simultaneous effect budgets respect low/medium/high quality. Low-quality mode caps canvas DPR at 1; primary helper effects are preferred over ambient match sparkles when saturated.
- DOM particle budgets now respect the existing quality/power preference rather than an unconditional 60 fragments per batch.
- Resize and preference listeners/observers are released on disposal.

## Validation / limits

247 unit tests pass. Browser FX audit: 16 synchronous effect emissions produce **one** layout read, where the previous emit path unconditionally read layout 16 times. Resize, low-resolution rendering, pause/resume and cleanup pass. Immediate pointer input during another falling region, unique settled cells, hearts persistence and expanded mocked admin denied/request failure/retry/pending tests pass. This is a reduction in a specific source of work, not an FPS claim or a claim that all lag has been eliminated. Physical Android GPU/thermal/frame-time profiling is still needed. Royal Match's rendering architecture and production optimization cannot be inferred from visual complexity alone; this game's DOM/Canvas WebView workload is different.
