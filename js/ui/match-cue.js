// Presentation-only cascade progression, never changes engine/replay state.
export function matchCue(){let moves=null,wave=0;return {next(remaining){if(moves!==remaining){moves=remaining;wave=0;}const index=wave++;return {name:['match','match2','match3'][index%3],pitch:Math.min(1.18,1+index*.045),volume:Math.min(.9,.66+index*.04)};}};}
export const PIECE_TINT={lion:'#ffd42c',diamond:'#10ceff',pearl:'#f51937',crown:'#c570ef',hexagon:'#87ee0a'};
