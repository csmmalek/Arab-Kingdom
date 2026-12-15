# Three.js
Vendored from npm `three@0.160.1`: `build/three.module.min.js` and `examples/jsm/utils/BufferGeometryUtils.js`.
MIT license in `LICENSE`. The utility's `three` import points to the adjacent vendored module so no CDN/import map is required in Android or offline mode.
Used only by the dynamically imported home palace scene. No third-party king or castle model is included; those meshes and their articulation are constructed in `js/ui/palace-3d.js`.

The premium opening renderer additionally uses the matching `three@0.160.1`
`GLTFLoader.js` and `RoomEnvironment.js` from npm. Their `three` imports are
rewritten to the same local module, and the loader's utility path points to
local `BufferGeometryUtils.js`. All remain MIT under the adjacent LICENSE.
