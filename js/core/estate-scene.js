// Normalized masks for the licensed CC0 city-garden composition; saved task IDs unchanged.
export const ESTATE_ZONES=[
 {id:'clear',rects:[[0,.90,1,.10]]},
 {id:'path',rects:[[.25,.56,.5,.34]],exclude:[[.39,.62,.23,.18]]},
 {id:'trees',rects:[[0,.38,.25,.46],[.75,.38,.25,.46]]},
 {id:'fountain',rects:[[.39,.62,.23,.18]]},
 {id:'flowers',rects:[[0,.80,.25,.20],[.75,.80,.25,.20]]},
 {id:'gate',rects:[[0,0,1,1]]},
];
export function estateStage(value){return Number.isInteger(value)?Math.max(0,Math.min(6,value)):0;}
export function estateLayers(stage){return ESTATE_ZONES.slice(0,estateStage(stage));}
