# Licensed external-asset restyle

The eight files listed in `licensed-scenes.json` replace the previous generated backgrounds. The user explicitly approved changing the visual direction to a cohesive licensed external asset group. This does not imply approval of every review prototype.

Architecture, trees, ruins, fountain and boat are derivatives of Tiny Speck's Glitch artwork, dedicated by the original publisher to CC0 1.0. Exact original paths, immutable commit, blob IDs and source/output SHA-256 values are retained in `art-review/abbasid/{manifest,extras-manifest}.json`. The unchanged publisher dedication is copied to `UPSTREAM-GLITCH-README.md` in this directory so it accompanies the shipped assets. The Glitch trademark and logo are excluded by that dedication and are not used.

These are **compositions**, not eight unchanged downloaded images: a local deterministic Pillow script places the external parts, adds gradient sky/ground/path/water shapes, and adjusts color/blur. No AI image generation was used for these replacements. The style is a simplified illustrated city-garden/waterfront, not the former detailed royal painting and not a physically simulated 3D restoration. Fountain artwork is a whimsical creature fountain from the same game collection.

Reproduce with `python tools/compose-licensed-scenes.py` (Pillow required). `--review` writes only to `.arena/licensed-scenes/`. The script verifies input hashes first. Rendered source parts and the conversion description remain outside runtime packaging. SWF, Ruffle, PNG working captures and tooling dependencies never ship. Runtime receives only the compressed WebPs and attribution.

Restoration pairs share framing. Normalized masks were updated for the new component locations. Existing task IDs, ordering, costs, earned stars, saves, cloud snapshots and rewards remain unchanged. Home scenery is decorative; gameplay uses a softened variant for board legibility.

This resolves the eight explicitly known generated background files, **not** all asset provenance. The separate gameplay piece/wood/reference-derived groups and other undocumented asset groups still require review; `external-art` remains pending. Human art acceptance on the real devices is also outstanding.
