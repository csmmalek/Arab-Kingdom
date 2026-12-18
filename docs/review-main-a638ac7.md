# Review of external gameplay changes at a638ac7

Reviewed origin/main a638ac70ac1403be0e9d7a9760728a6be1a8c06b and predecessor d54a632. Active session branch remains unchanged; no merge/cherry-pick performed. Reviewed a git archive in an isolated ignored directory. Baseline session branch tests: 186/186. External snapshot: 65/65 after supplying installed functions/netlify dependencies; initial dependency-related failures were environmental, not product defects. Passing tests do NOT cover the failures below. No native device or live external audio download verification.

## What changed
- Incremental beginAction/stepCascade engine, per-cell/piece visual locks and fall timing metadata.
- Special+ordinary swap match processing and separate light-ball transformation frame.
- Ice2 uses ice1 appearance after losing one HP; difficulty labels and timeline changes.
- External ion-sound URLs replace procedural sound generation.

## Blocking findings

### 1. Ordinary TNT is 5x5, not the required 3x3
`js/core/engine.js`, fire(), case tnt: radius:2 and area(r,c,2).
Runtime reproduction: flat stable 8x8 board, TNT at index 27, beginAction(27,27), stepCascade(), inspect clear pop effects. Result: 24 neighboring pieces removed, plus the consumed center = 25 cells. Required: eight neighbors plus center = nine. This is not an instruction to change two-special combos.

### 2. Accepted second hammer can consume a tool but apply no damage
`js/core/engine.js`, _ensurePending()/beginBooster()/stepCascade(): the same pend.ctx.hit is retained through clear → gravity and a new action during cascade.
Runtime reproduction:
1. Place ice2 HP2 at index 27 with a unique blocker ID.
2. beginBooster('hammer',27); stepCascade(); stepCascade(). HP is 1 and phase is cascade.
3. beginBooster('hammer',27) returns true; stepCascade(). HP remains 1 instead of breaking.
`damageBlocker` sees the old ID in ctx.hit and suppresses the second independent hit. UI calls spend(tool) on accepted beginBooster. Context isolation/damage-wave semantics need fixing, not just a new visual effect.

### 3. New input can shorten an unrelated fall's resolution deadline
`js/ui/game-view.js`, schedulePump clears the existing global pumpTimer; trySwap starts it again using SWAP_MS (~145 ms) and tool tap uses 0. An existing long fall can last ~283 ms (distance 7). New stable-region input can therefore advance shared gravity/cascade before the other region's visual fall completes. Cell locks protect input only; they do not gate stepCascade/findMatches/gravity. Needs region-aware scheduling/reservations or at minimum preservation of unrelated pending deadlines with tests. Code-path finding; not claimed as a recorded native visual reproduction.

### 4. Audio is remote-only, not downloaded/bundled
`js/config/sounds.js`: ten jsDelivr URLs; no corresponding local sound assets added in these commits. `sound.js` fetches at runtime. Fresh offline APK cannot fetch these effects. Repository/package MIT declaration alone is not an inspected per-asset provenance record. Listening quality and URL availability were not verified here. The new player also has no global voice cap or active-source tracking; muting/background cannot stop already-playing BufferSources or cloned HTMLAudioElements via this manager. It must retain and release active sources, enforce voice limits and use local licensed files.

## Integration hazard (not a deletion attributed to the two gameplay commits)
Merge base between session branch and main is a27ceac. Main does not contain the session branch's later local journal/season/wallet/outbox, native Google bridge, Supabase, replay and APK signing/version-code work. Comparing whole trees shows those absent, but the two reviewed gameplay commits did NOT themselves delete them. Replacing our files wholesale with main would lose them. Use a deliberate integration preserving both lines, never overwrite the branch with the remote tree.

Main's Android workflow lacks the current branch's cached debug signing identity, monotonic versionCode, native social-login plugin setup and explicit signature verification. Building main directly is not equivalent to the verified APK44 pipeline and cannot be assumed to install over it.

## Disposition
Not approved as problem-free or ready for a replacement APK. Keep APK44/current branch intact. Integrate gameplay changes selectively, fix the reproductions, then rerun existing 186 tests plus external tests and real browser interleaving/reload/audio-lifecycle audits. Do not remove tests to get a green result.
