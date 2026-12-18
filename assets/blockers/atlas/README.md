# Obstacle damage states

Cropped from the obstacle reference image supplied by the user in this conversation (`file_00000000440082119282450300bc72d6.png`). No license or third-party authorship is inferred from the upload; the owner should confirm distribution rights before publishing.

Ten families, each with three states: `0` intact, `1` damaged, `2` destruction debris. State 2 is rendered only as a transient destruction effect. Edge-connected near-black background was removed; files have a consistent 256×256 transparent canvas.

Existing compatible obstacles use these states. Additional gameplay obstacles are Stone (201), Royal Candle (211), Powder Bomb (221), Sealed Portal (231), and Chained Orb (241). The Powder Bomb emits a radius-one blast when destroyed. The portal is a destructible energy barrier, not a teleport mechanic. Difficulty of the late levels needs playtesting after these additions.

The light ball in `assets/specials/light.svg` is an original procedural illustration without a fuse. `assets/boosters/tnt.svg` is a separate original dynamite illustration. They are not the same piece and retain distinct engine behavior.
