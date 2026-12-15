# Hearts: charge confirmed losses, never starts or victories

Cause: the old local launch handlers called `takeLocalLife`, and Supabase `ak_begin_round` subtracted a life before playing. Both paths have been changed.

- Cloud start checks available hearts and refreshes regeneration, but does not spend one. Only a newly verified lost-round settlement consumes one. Stored duplicate settlements return the same receipt without a second debit. An abandoned/unverified session is not treated as a loss.
- Migration 016 marks all existing rounds as already prepaid, then defaults new rounds to not prepaid. Old in-flight rounds cannot be charged twice. No mass wallet edits/refunds or progress deletion were performed.
- Server regeneration remains 25 minutes. Loss at full hearts starts the timer at loss, not launch; loss below maximum preserves partial progress. Heart balances never become negative.
- Local launch and resume do not consume. Terminal loss confirmation (give up/retry) consumes once with a persisted loss ID; a rescue/continue followed by victory does not consume. Pause exit preserves the round without charge. Guardians use the same local loss policy.
- Fixed the obsolete exit-button wording which incorrectly promised a heart deduction.

Validation executed: 247 unit tests pass. Actual browser audit covers start → win, pause exit → resume, final loss, rescue → win, and reload persistence. Live Supabase rollback fixture covers start/retry/win unchanged; a loss exactly once; legacy prepaid rounds; regeneration; non-negative balance. All fixtures rolled back, no real player balances altered.

Cloud migration deployed; existing APKs immediately get corrected online semantics. Offline/local behavior requires the new client build. Native physical-device validation remains unperformed. This correction does not claim the outstanding art/inventory/rarity/special-mode backlog is complete.
