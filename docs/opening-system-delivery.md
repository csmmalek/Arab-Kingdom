# Premium openings — implementation and honest acceptance report

## Implemented and integrated

- Existing plain ES module/Capacitor game retained. No match-3, multiplayer, card download or wallet replacement.
- A lazy Three.js scene using matching GLTFLoader, real GLB meshes, AnimationMixer and animated top/bottom. Source normalization is evaluated AFTER posing the imported FBX skeleton (essential for correct scale).
- Six separately exported GLBs: wooden, silver, crystal, golden, dragon, Arabian. **These are derivatives of the same licensed Quaternius animated base**, with material variations and supplemental geometric ornaments/lock clip, not six independently sculpted AAA assets or Blender originals. Exact bytes, hashes and clips in `assets/chests/manifest.json`. Rebuild with `node tools/build-opening-models.mjs`; it obtains the matching MIT Three.js exporter from npm if absent.
- Twelve-state opening controller, actual animated lid, lock movement, particles, emissive light, geometric light rays, pedestal, camera approach and mythical camera drift. Five visual profiles. Bounded Points particles (48 low-power, 64–220 normal), no fullscreen DOF/bloom passes. Low-end downgrade disables shadows and reduces DPR/particles after sustained slow frames.
- Separate 3D foil-like pack and jagged detachable seam strip; card rises/rotates/flips using real existing downloaded artwork. Physical metallic/clearcoat surface plus animated spectral highlight shader. This is a simple geometric tear, not cloth/foil physics simulation.
- Real chest purchase receipt and real card collection receipt integration in the existing shop/album. Server grants happen in the existing atomic/idempotent RPCs, BEFORE presentation. The animation has no grant/roll/purchase API. Claim only dismisses already-saved results. Next card consumes the same descriptor, not another purchase. Requests remain owner-pinned; account change closes the scene. Rendering failure does not reinterpret a successful purchase as a failed transaction.
- Chest history reads the latest 20 actual RLS-owned purchase receipts, with visual-only replay and account-change isolation; never repurchases or regrants.
- Skip, reduced motion, background pause, scoped audio stops, model/texture/material/renderer disposal, context-loss accessible receipt fallback and modal-removal cleanup.
- Eleven newly downloaded non-silent CC0 OGG foley recordings: wood creak/shake, hinge, metal latch/click, package opening/tear, pack/card slide, card flip/collect. Recorded original files preserved; provenance/hashes under `assets/sounds/`. Existing licensed charge/impact/reward recordings layered at state markers. No newly synthesized sound. The original game's unrelated recordings and music remain intact.
- Saved master/music/SFX volume sliders added to Settings, existing mute toggles preserved. One existing WebAudio context/voice pool; gesture restrictions respected.
- Settings → 3D Treasure Studio exposes six profiles and five visual tiers without purchases/rewards. `opening-studio.html` is a standalone browser entry for review. It explicitly labels artistic previews; mythical/legendary card inventory is NOT fabricated.

## Tests actually executed

- 246 unit tests passing, including six GLB parse/open/close/unlock playback checks and downloaded source/OGG checksum checks.
- `tools/opening-matrix-audit.mjs`: twelve actual WebGL scene create/dispose cycles: six GLBs, five visual profiles, one real card texture; eleven OGG files decoded via browser audio and verified non-silent. No page exceptions.
- `tools/opening-scene-audit.mjs`: actual idle/open/celebration scene and modal teardown; screenshots captured locally.
- Updated `tools/supabase-cutover-audit.mjs`: actual purchase/album transport mocks, 72-art resource gate, opening/skip reveal, unchanged one-time wallet deduction, plus prior auth/reconnect/settlement tests. This is mocked browser transport, NOT certification of a live purchase by the new renderer.
- Home four-size Arabic/English layout, small dialogs and immediate-input game-feel browser regressions passed.

## Performance findings, not promises

The available Chromium environment uses software WebGL, not a physical Android GPU. Low-mode smoke samples during rapid scene cycling ranged about 33–267 ms median (1–4 measured frames per scene, startup dominated); the earlier long high-mode scene recorded about 217 ms median / 433 ms p95. These numbers **do not meet 60 FPS** and the short smoke samples are not statistically useful benchmarks. They verify resource/render paths, not hardware performance. The renderer records raw (unclamped) frame timing, uses capped simulation deltas and degrades quality; frame reports are not artificially reported as 60 FPS.

Physical Android frame-time, thermal, memory and audio-latency tests are still required. No assertion of zero memory leaks: repeated disposal removed every canvas and explicit GPU resources were released; browser/native heap soak testing has not been performed.

## Not completed — do not advertise as complete

- Six original high-detail Blender sculpts, editable BLEND/FBX files and authored PBR texture sets. Current assets are real animated low-poly CC0 derivatives, not the full requested art bar.
- Separate server-owned unopened chest inventory, keys, timed unlocking, six new purchasable chest SKUs, randomized chest probability tables and card-pack reward history. Existing purchased-chest history is implemented. Current three live SKUs retain their existing fixed rewards and immediate server grant semantics. No fake unopened/key inventory was added.
- Five economic card rarities. Current 72-card server economy remains common/rare/epic; legendary/mythical are art-review VFX profiles only. No undisclosed odds or duplicate-compensation changes were made.
- A separate new recorded source for every requested audio category (key insertion, dedicated foil crinkle, mythical orchestral sting, gemstone resonance, magical idle ambience).
- Physically simulated wrapper tearing, realtime DOF or fullscreen bloom, reward-to-inventory flight and inline open-again purchase confirmation. Users can close the receipt and deliberately buy again through existing confirmation.
- Final physical-device performance approval and full live transaction integration certification.
- Earlier obstacle request's special/boss mechanics, rescue and coin-rush modes remain outside this opening-system implementation.

## Integration and safety

`ChestManager.openAcknowledgedReward` accepts only actual acknowledged service results. Its descriptor validation is not cryptographic reward authority; Supabase remains authority. Never call it with fabricated results in production. `RewardManager` is visual deduplication, not a substitute for server idempotency.

WebGL asset failure preserves the receipt in accessible DOM. Presentation exceptions are caught separately after successful purchase; no extra request is sent and no charge is rolled back client-side. Auth-change cleanup removes old-owner content.

No economic migration or Supabase deployment is introduced by this presentation release. Existing old APK purchases/rounds remain supported.

## ZIP contents and use

The delivery archive includes reachable runtime modules, existing UI dependencies/assets, new models/foley, source generation/inspection tools, unit/browser audit scripts, licenses and this report. The 72 cloud card images remain a Settings resource download, preserving the existing user requirement. Run `python3 -m http.server 8080 --bind 0.0.0.0` from the extracted root, then open `/opening-studio.html` or `/index.html`. WebGL must be available; account purchases require the existing configured Supabase project. No private signing or service-role keys are included.
