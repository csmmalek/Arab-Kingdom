# User-supplied icy boosters
Cropped from the image attached by the user in this session (`1796994042034.png`, 1276×768). Connected black background was removed; internal dark detail was retained. No external asset library was used. Propeller rotor/body masks are rough animation-study separations, not original artist layers. Original layered transparent artwork would improve occlusion and edge quality. These assets are used only by `/new-assets-preview.html` and have not replaced the game's shipped assets. Rights/ownership were not independently verified.

Production integration update: these PNGs are now used by actual gameplay as well as previews. The flight body/rotor alpha masks were corrected to remove the duplicate belly from the rotating layer; only the upper blade/hub pixels rotate, while the lower body stays fixed. This is still a manually separated flattened source, not recovered original artist layers.

## Mobile runtime derivatives

The `.webp` counterparts are 192px-bounded alpha-preserving derivatives of the existing PNG art (Pillow LANCZOS, WebP quality 94). Runtime board/helper rendering now uses those small textures; original PNG sources are retained. Body/rotor canvas proportions stay aligned. This reduces decoded/upload size during mass helper transformation without changing artwork or mechanics.
