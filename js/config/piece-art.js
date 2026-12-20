// User-supplied transparent art. Preserve saved engine/replay IDs and color semantics.
const visualNames={lion:'gold',hexagon:'green',diamond:'blue',pearl:'red',crown:'purple'};
export const PIECE_ART=Object.freeze(Object.fromEntries(Object.entries(visualNames).map(([id,name])=>[id,`pieces-user-royal/${name}.png`])));
export function pieceAsset(path){const match=/^match3_gems\/(lion|hexagon|diamond|pearl|crown)(?:\.(?:webp|svg|png))?$/.exec(path);return match?PIECE_ART[match[1]]:path;}
