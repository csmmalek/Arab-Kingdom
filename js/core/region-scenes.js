// Composition-aligned masks for CC0 city-garden and waterfront illustrations.
// Task IDs, sequence, costs and persisted progress are not changed by the art restyle.
export const REGION_ZONES={
 oasis:[
  {rects:[[0,.85,1,.15]]},
  {rects:[[.23,.65,.54,.23]]},
  {rects:[[.27,.55,.46,.12]]},
  {rects:[[0,.38,.25,.44],[.75,.38,.25,.44]]},
  {rects:[[0,.79,.25,.21],[.75,.79,.25,.21]]},
  {rects:[[0,0,1,1]]},
 ],
 harbor:[
  {rects:[[0,.85,1,.15]]},
  {rects:[[0,.76,.62,.15]]},
  {rects:[[.53,.76,.45,.14]]},
  {rects:[[.73,.49,.27,.28]]},
  {rects:[[0,.36,.26,.40]]},
  {rects:[[0,0,1,1]]},
 ],
};
export const regionLayers=(id,stage)=>REGION_ZONES[id]?.slice(0,Math.max(0,Math.min(6,Number.isInteger(stage)?stage:0)))||[];
