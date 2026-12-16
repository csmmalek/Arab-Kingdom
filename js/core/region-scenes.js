// Normalized masks over paired, composition-aligned original restoration art.
export const REGION_ZONES={
 oasis:[
  {rects:[[.30,.61,.36,.09],[.36,.77,.2,.19]]},
  {rects:[[.37,.33,.30,.29]]},
  {polygons:[[[0,.89],[.43,.57],[.50,.60],[.07,.95]],[[.34,.49],[.58,.48],[.81,.37],[.84,.40],[.67,.54],[.68,.62],[.56,.65],[.38,.62]]]},
  {rects:[[0,.12,.19,.65],[.43,.09,.18,.23],[.77,.21,.23,.61]]},
  {rects:[[.18,.08,.26,.36]]},
  {rects:[[0,0,1,1]]},
 ],
 harbor:[
  {polygons:[[[0,.56],[.18,.50],[.44,.43],[.58,.43],[.58,.48],[.17,.62],[0,.67]]]},
  {polygons:[[[0,.64],[.71,.43],[1,.46],[1,.55],[0,.78]]]},
  {polygons:[[[.37,.61],[.57,.56],[.69,.75],[.49,.80]]]},
  {rects:[[.52,.61,.42,.34]]},
  {rects:[[0,.21,.51,.19]]},
  {rects:[[0,0,1,1]]},
 ],
};
export const regionLayers=(id,stage)=>REGION_ZONES[id]?.slice(0,Math.max(0,Math.min(6,Number.isInteger(stage)?stage:0)))||[];
