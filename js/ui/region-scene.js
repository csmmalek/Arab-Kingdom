import {el} from './dom.js';
import {regionLayers} from '../core/region-scenes.js';
const images=new Map();
function load(id){
 if(!images.has(id))images.set(id,Promise.all(['ruined','restored'].map(state=>new Promise((resolve,reject)=>{
  const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('REGION_IMAGE'));image.src=`assets/estate/${id}-${state}.webp`;
 }))).catch(error=>{images.delete(id);throw error;}));
 return images.get(id);
}
// Read-only rendering; building and earned-star validation live in core/garden.
export function regionScene(id,value){
 id=id==='harbor'?'harbor':'oasis';
 const stage=Math.max(0,Math.min(6,Number.isInteger(value)?value:0)),canvas=el('canvas',{role:'img','aria-label':`${id} ${stage}/6`}),root=el('div',{class:'built-region-scene','data-region':id,'data-stage':stage,'data-render':'loading'},canvas);
 canvas.width=672;canvas.height=900;
 load(id).then(([before,after])=>{
  if(!root.isConnected)return;const ctx=canvas.getContext('2d');if(!ctx)throw Error('REGION_CANVAS');
  const w=canvas.width,h=canvas.height;ctx.drawImage(before,0,0,w,h);
  for(const zone of regionLayers(id,stage)){
   ctx.save();ctx.beginPath();for(const [x,y,rw,rh]of zone.rects||[])ctx.rect(x*w,y*h,rw*w,rh*h);
   for(const polygon of zone.polygons||[]){polygon.forEach(([x,y],i)=>i?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h));ctx.closePath();}
   ctx.clip();ctx.drawImage(after,0,0,w,h);ctx.restore();
  }
  root.dataset.render='ready';root.dataset.buildLayers=String(stage);
 }).catch(()=>{
  if(!root.isConnected)return;root.dataset.render='fallback';root.replaceChildren(el('p',{role:'status'},'تعذر تحميل مشهد المنطقة · Area artwork unavailable'));
 });return root;
}
