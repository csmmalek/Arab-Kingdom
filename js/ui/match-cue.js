// Presentation-only cascade progression, never changes engine/replay state.
export function matchCue(){let moves=null,wave=0;return {next(remaining){if(moves!==remaining){moves=remaining;wave=0;}const index=wave++;return {pitch:Math.min(1.18,1+index*.045),volume:Math.min(.9,.66+index*.04)};}};}
export const PIECE_TINT={lion:'#ffd455',diamond:'#5cdaff',pearl:'#ff655f',crown:'#b8e85b',hexagon:'#c797f0'};
