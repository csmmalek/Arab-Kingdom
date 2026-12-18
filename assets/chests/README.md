# Arab Kingdom chest derivatives

Six real animated GLB variants built from the CC0 Quaternius source under
`source/`. These are material/ornament derivatives of one model, NOT six
independently sculpted original AAA models. See source/ATTRIBUTION.md for
upstream license, artist and download evidence. No original `.blend` or `.fbx`
was acquired or created.

`manifest.json` pins exported bytes/hashes and contains clip names.
`tools/build-opening-models.mjs` is the editable/reproducible derivative source.
Original artistic additions in that script (simple ornaments and lock clip)
may also be used under CC0; Quaternius remains credited for the base model.

Runtime uses the six variant files, not the source evaluation GLB. Each includes
`Chest_Open`, `Chest_Close`, and `AK_Unlock` tracks. No external texture download
is required; these are material-factor assets, not authored PBR texture sets.

## Earned-vault thumbnails
`thumbs/{wooden,silver,crystal,golden,arabian}.webp` are static renders of the shipped GLBs and actual OpeningScene materials, produced with `tools/render-chest-thumbnails.mjs` and resized/compressed to 240×240 WebP. No additional third-party art. The runtime list uses static thumbnails (no five simultaneous WebGL contexts); only the selected opening launches a 3D scene. These profiles still share the original chest base geometry and are not five independently sculpted originals.
