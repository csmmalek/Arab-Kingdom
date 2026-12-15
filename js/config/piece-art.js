// User-reference artwork, stable engine/replay color IDs.
export const PIECE_ART=Object.freeze(Object.fromEntries(['lion','hexagon','diamond','pearl','crown'].map(id=>[id,`gameplay/${id}.webp`])));
export function pieceAsset(path){const match=/^match3_gems\/(lion|hexagon|diamond|pearl|crown)(?:\.(?:webp|svg|png))?$/.exec(path);return match?PIECE_ART[match[1]]:path;}
