# Mobile repair checkpoint

- Constrained modal flex sizing, native vertical scrolling and compact mobile typography.
- Local shop tools now use a compact grid with translated labels instead of the full-width shop illustration class.
- Expedition/shop optional children are filtered (native replaceChildren(null) rendered literal text).
- Centered smaller start button; home layout audit passes in Arabic/English at four sizes.
- Home uses device-local persisted hearts: one deducted before normal/boss journey entry; a heart regenerates every 25 minutes. Practice testing remains free. No Supabase wallet mutation. Entry rather than first-move debit is deliberate, so quitting cannot bypass the debit.
- Profile header goes directly to the Supabase profile rather than a duplicate account chooser. Full unified offline/cloud profile editing remains unfinished.
- Added create-alliance shortcut for signed-in players without an alliance, using existing backend; social is still legacy Firebase and is not claimed migrated or fixed.
- Local graphical developer panel accessible from settings: prices, level moves/colors, free testing and per-level reset. Tuned levels do not grant local rewards. This is not comprehensive cloud administration.

Validation: 205 unit tests; home layout browser audit; mobile dialogs audit at 320×568 (fit/scroll/no horizontal overflow/no literal null). Device touch testing and new APK pending. Cards, final season rewards, Supabase social and full developer administration remain outstanding.
