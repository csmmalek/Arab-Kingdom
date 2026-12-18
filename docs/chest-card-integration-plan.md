# Arab Kingdom — premium opening system: integration plan

## Baseline and sequence

APK 53 was built and published successfully from `7646ffa5f77faaf0a410fc6682828346caa4b42b` before starting this work. GitHub run: https://github.com/csmmalek/Arab-Kingdom/actions/runs/49470875514 . Existing 237 tests passed in that workflow. Native physical-device validation and same-certificate comparison with APK 52 remain unverified; release downloads are blocked by this environment's release-assets host restriction.

This is an implementation plan, not a claim that the requested cinematic system is complete.

## 1. Inspected architecture

- Framework: plain browser ES modules, no React/Vue, no bundler required. Capacitor 9 Android WebView wrapper; `tools/prepare-web.mjs` walks imports from `js/main.js`, copies reachable modules plus CSS/assets into `www`. New modules outside `js` can be followed through relative imports.
- Board engine: deterministic custom match-3 in `js/core`. Do not replace or involve it in reward presentation.
- Existing Three.js: vendored MIT `three@0.160.1`, `js/vendor/three/three.module.min.js`, BufferGeometryUtils; existing palace renderer is separate. No GLB/GLTF models found. Reuse version, add matching GLTFLoader dependencies instead of introducing a second Three.js instance.
- UI: DOM helpers/modal ownership in `js/ui/dom.js`, royal blue/gold CSS, Arabic/English and RTL/LTR via `db.settings.lang`. Modal disposal and back navigation must work on touch and Android.
- Audio: `js/ui/sound.js` already has decoded WebAudio buffer cache, ten-voice cap, per-cue gain, mute/background lifecycle, mobile gesture unlock. Retain unrelated sound recordings. Extend this mixer through a scoped opening-audio adapter; do not create another AudioContext or start idle audio before interaction. Independent continuous master/music/SFX sliders are not currently implemented.
- Assets: 72 card artworks use the existing Settings resource download gate and pinned manifest. Keep that flow; do not duplicate card downloads or package all cards into the APK.
- Shop: `js/ui/supabase-shop.js` → `js/supabase/commerce.js` → `ak_purchase`. Catalog has three real chest SKUs (`snow`, `royal`, `treasure`), fixed server-owned rewards, owner-pinned persisted purchase intent and idempotent receipt. Current chests are immediate purchases, not unopened inventory entries.
- Cards: `js/ui/collection.js` → `js/supabase/collection.js` → server collection RPC. Server draws real cards 1–72, stores copies and duplicate dust in one transaction. Three existing economic rarities, three pack products, quantity 1/5. Current reveal is a simple DOM grid.
- Daily gifts: `community('daily')` has existing server validation. Keep that reward authority.
- Economy: actual account wallets/inventory are in Supabase; device-local journey coins are a distinct untrusted economy. Presentation must never bridge those balances.

## 2. Integration contract (before implementation)

1. A user action confirms a real existing product with its existing price and owner-pinned request ID.
2. The real service returns its acknowledged immutable receipt; only then build a presentation descriptor `{receiptId, owner, source, rewards, presentationTier}`.
3. Animation consumes descriptors; it has **no wallet mutation API**. Claim means dismiss/acknowledge presentation, never credit again. Skip reveals the same receipt; open-again calls the original purchase flow with a new deliberate user confirmation, not an animation callback.
4. Network uncertainty retains the existing pending request. Never roll random rewards client-side, infer server success from animation completion or repeat purchases on render/reconnect.
5. Account change aborts presentation and drops card textures and private descriptors. Receipt replay is visual only.
6. For current cards, economic rarity remains common/rare/epic. Five visual tiers can be exercised in a clearly labeled no-reward art-review scene, but legendary/mythical collectible rarity must not be falsely advertised as real until a server catalog, card IDs, odds, duplicate compensation and admin policy are implemented and tested.
7. Likewise six chest visuals do not automatically create six saleable products. Introduce unopened chest inventory, keys, unlock receipts, reward tables and history via reviewed additive migrations; leave existing SKUs and receipts intact.

## 3. Module layout

- `/src/chest/ChestManager.js`: mount one owned scene, choose one of six model manifests, orchestration.
- `/src/chest/ChestAnimationController.js`: explicit twelve-state machine, AnimationMixer clip transitions, skip/reduced-motion policy; rear-hinge lid and separate lock tracks.
- `/src/cards/CardOpeningManager.js`, `CardAnimationController.js`: wrapper tear, per-card reveal queue, real downloaded card textures, tier treatment.
- `/src/rewards/RewardManager.js`: validate presentation descriptors and deduplicate display; no economic grants.
- `/src/audio/AudioManager.js`: adapter to existing sound manager, scoped layer timing/handles and cleanup.
- `/src/vfx/ChestVFXController.js`: bounded Points particles, emissive surfaces, ray geometry, modest lights; no mandatory fullscreen postprocessing.
- `/src/chest/AssetManager.js`: pinned model/texture/audio manifest, hash/size validation, GLTFLoader, clip inspection, disposal/refcount.
- Requested asset folders: `/assets/chests`, `/assets/textures`, `/assets/particles`, `/assets/sounds/{chest,cards,ui}`, `/assets/music`. Card artwork remains in the existing resource system.
- Existing shop/collection screens call a lazy-loaded opening overlay only after successful receipts. Failure to load WebGL/assets shows the actual reward receipt in accessible DOM, not a flat image advertised as 3D.

## 4. Asset acquisition and art gates

- Research each requested source. Accept only verified commercial-use AND standalone redistribution rights, since the requested final ZIP includes originals. No NC/ND assets, ripped game art, unclear mirrors or assumed licenses.
- Prioritize animated assets; inspect GLB JSON/buffer chunks, node graph, lid hinge pivot, animation samplers/channels, embedded images/materials and bounds before use. Record author, source URL, actual download URL, exact upstream commit when mirrored, SHA256 and license text.
- Kenney graphics were rejected earlier; do not quietly use them as final art. Kenney audio remains eligible. Animated Quaternius chest is a candidate to inspect, not automatically final quality. Some newer Quaternius licenses restrict standalone redistribution; verify the exact pack's license.
- If original modeling is necessary, use Blender source/export scripts and deliver editable source plus actual generated GLBs. No flat chest sprite substitute and no claim of hand-authored Blender files if not produced.
- Audio: actual recorded wood, metal, foil and card foley; distinct licensed charge/impact/shimmer layers. Preserve full source recordings plus edited WAV/OGG derivatives and event cue sheet. No synthesized beeps or fabricated source links.

## 5. Cinematic and mobile budget

Twelve explicit states: idle → activation → charging → shake → unlock → opening → light burst → explosion → reward rising → reveal → celebration → claim. Layer audio on event markers, not independent unbounded timeouts. Five reveal profiles with distinct color/camera/intensity; animation never determines the reward.

One visible opening renderer, adaptive DPR 1–1.5 (low quality 1), capped delta time, 30fps graceful low-power mode, 256px/512px shadow map only where affordable, limited dynamic lights, roughly 80–240 particles depending on tier, pooled geometries/materials, no heavy DOF/bloom on low-end devices. Pause RAF/audio on hidden page. Dispose renderer, textures, mixers, listeners and resources on every close, context-loss or owner change. Targets are budgets, not measured results or guaranteed device FPS.

## 6. Acceptance and delivery gates

- Asset validation report for all six models and all animation clips/materials, all recorded sounds and source rights.
- State-machine unit tests (skip at every state, double taps, close, hidden/resume, reduced motion).
- Receipt tests (duplicate, pending retry, owner switch, unchanged balances after repeat reveal/claim, bad descriptor rejected).
- Browser WebGL mobile viewport audits for six chests/five visual tiers, card textures, touch, audio mute/gesture, console errors, context loss, teardown/reopen cycles and frame-time samples. Physical Android GPU tests remain a separate gate.
- Additive SQL integration tests with rollback fixtures for inventory/keys/odds/claim/history before economic deployment.
- Keep APK 53 as the pre-feature baseline. Build a later APK only after the new system's gates pass.
- Final ZIP contains only implemented sources/assets, license report, integration guide and measured performance report; no keys, card cache, node_modules, or unverified marketing claims.

## Current status

Baseline APK published. Phase 1 inspection and technical plan complete. Phase 2 research starting. No new chest/card opening implementation or reward schema has been deployed by this plan.

### First implementation increment (after APK 53)

- Acquired and structurally inspected three actual GLBs through GitHub's allowed API. Rejected two static alternatives. Retained one Quaternius animated source (398,908 bytes, four animation clips, two meshes), license checked on the exact upstream Platformer Game Kit page. Attribution/hash and inspection report are in `assets/chests/source/`. This is NOT yet a final six-chest collection.
- Implemented pure `src/chest/ChestAnimationController.js`: twelve states, bounded frame advances, pause/disposal, skip, reduced-motion, deliberate claim.
- Implemented presentation-only `src/rewards/RewardManager.js`: real current receipt shapes, immutable descriptors, owner binding and session visual deduplication; no currency grant/purchase/random APIs. It is not yet wired to existing purchase screens.
- Added `tools/inspect-glb.mjs` and six foundation tests. No new opening renderer, new audio, economic migrations or live opening UI deployed yet.
- Research candidates: Quaternius source pack https://quaternius.com/packs/ultimateplatformer.html (exact pack CC0 verified); recorded chest foley https://freesound.org/people/The_Frisbee_of_Peace/sounds/573654/ (candidate only, not downloaded); foil foley https://freesound.org/people/unfa/sounds/555695/ (candidate only, not downloaded); texture rights https://polyhaven.com/license and https://docs.ambientcg.com/license/ (no textures acquired yet).
- Blender executable was not present during initial inspection. Original `.blend` production has not begun. Do not represent automated geometry or supplied GLBs as Blender-authored originals.
- Remaining required source reviews include Fab, Sketchfab per-asset availability, 3dmodelhub, Pixabay/Mixkit/SFXBrew. No assets from these sources have been acquired or approved.

### Presentation implementation follow-up

See `docs/opening-system-delivery.md` for the current integrated renderer, six derived GLBs, eleven new recorded OGG sources, receipt/album integration, volume controls, browser smoke tests and **explicit incomplete items**. Earlier paragraphs describe the initial baseline, not current implementation status. The remaining inventory/key/rarity economy and original-art/performance gates have not been silently waived.
