# Downloaded Kenney sound effects

Author: Kenney. Source: https://github.com/iwenzhou/kenney (Kenney Asset Pack mirror). CC0 1.0; copied repository license in LICENSE.md. Original Ogg bytes, not synthesized or generated.

- `click.ogg` ← `Audio (295 files)/UI sounds (50 sounds)/click3.ogg`
- `swap.ogg` ← `Audio (295 files)/Casino sounds (50 sounds)/cardSlide2.ogg`
- `land.ogg` ← `Audio (295 files)/Casino sounds (50 sounds)/chipLay1.ogg`
- `reward.ogg` ← `Audio (295 files)/RPG sounds (50 sounds)/handleCoins2.ogg`
- `hammer.ogg` ← `Audio (295 files)/RPG sounds (50 sounds)/chop.ogg`

Limited physical UI, slide, landing, coin and tool cues. Existing music and remaining effects unchanged; this is not a full audio replacement.

## Unity prototype routing
These are the same original bytes as `assets/audio/kenney/`; `manifest.json` records sizes and SHA-256. No new synthesis or third-party game assets.

`click` is UI/temporary loss feedback; `swap` accompanies accepted swaps; `land` is used for ordinary clear/landing; `hammer` is temporary boosted-impact feedback; `reward` is level-win feedback. These are short provisional cues, not final booster sound design, music, a listening approval, or proof of Unity import/playback. The runtime uses eight preallocated AudioSources, a mute preference isolated from the web account, and pause/focus cleanup.
