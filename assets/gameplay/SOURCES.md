Gameplay pieces and wood texture extracted from user-supplied IMG_٢٠٢٦١٢١٥_٠٩٤٨٣٩.jpg. Transparent ordinary pieces keep stable engine/save IDs. Background is an AI-created scenery-only adaptation of that same user reference. No numbers or reference board are baked into the interactive board.

## Background replacement
`garden-castle.webp` is now a softened composition from the licensed city-garden set, **not** the generated scenery described above. Its current hash and derivation are in `../scenes/licensed-scenes.json` and `../scenes/LICENSED-SCENES.md`. This replacement does not resolve the separate provenance of the piece/wood/shield/reference-derived assets in this folder.

## Ordinary-piece retirement after APK75
The five reference-derived ordinary piece WebPs are now excluded from the **next** package. Runtime color IDs map to the existing licensed Kenney PNG group under `assets/pieces-kenney/`; victory decoration uses the same mapping. Engine IDs, saves, matching, goals and replay rules are unchanged. This source change happened **after APK75 was built**, so APK75 still contains the prior ordinary piece art. Wood/shield/crate/reference-derived assets are not cleared by this replacement.
