// Normalized reconstruction masks over aligned original before/after artwork.
export const ESTATE_ZONES=[
 {id:'clear',rects:[[0,.90,1,.10]]},
 {id:'path',rects:[[.395,.42,.21,.12],[.25,.55,.50,.19],[.32,.70,.36,.20]],exclude:[[.315,.515,.37,.19],[0,.71,.32,.19],[.68,.71,.32,.19]]},
 {id:'trees',rects:[[0,.40,.38,.35],[.62,.40,.38,.35]],exclude:[[.315,.515,.37,.19]]},
 {id:'fountain',rects:[[.315,.515,.37,.19]]},
 {id:'flowers',rects:[[0,.70,.34,.20],[.66,.70,.34,.20],[.365,.43,.05,.13],[.585,.43,.05,.13]]},
 {id:'gate',rects:[[0,0,1,1]]},
];
export function estateStage(value){return Number.isInteger(value)?Math.max(0,Math.min(6,value)):0;}
export function estateLayers(stage){return ESTATE_ZONES.slice(0,estateStage(stage));}
