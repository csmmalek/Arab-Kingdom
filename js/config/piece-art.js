// Licensed Kenney CC0 restyle; engine/replay color IDs stay unchanged.
export const PIECE_ART=Object.freeze(Object.fromEntries(['lion','hexagon','diamond','pearl','crown'].map(id=>[id,`pieces-kenney/${id}.png`])));
export function pieceAsset(path){const match=/^match3_gems\/(lion|hexagon|diamond|pearl|crown)(?:\.(?:webp|svg|png))?$/.exec(path);return match?PIECE_ART[match[1]]:path;}
