import {estateLayers,estateStage} from '../core/estate-scene.js';
import {gardenScene} from './garden-scene.js';
import {el} from './dom.js';
let imagesPromise;
function textures(){
 if(!imagesPromise)imagesPromise=Promise.all(['ruined','restored'].map(state=>new Promise((resolve,reject)=>{
  const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('ESTATE_IMAGE'));image.src=`assets/estate/palace-${state}.webp`;
 }))).catch(error=>{imagesPromise=null;throw error;});
 return imagesPromise;
}
export function estateScene(value){
 const stage=estateStage(value),canvas=el('canvas',{role:'img','aria-label':`Palace restoration ${stage}/6`}),root=el('div',{class:'estate-scene','data-stage':stage,'data-render':'loading'},canvas);
 canvas.width=672;canvas.height=900;
 textures().then(([before,after])=>{
  if(!root.isConnected)return;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('ESTATE_CANVAS');
  const w=canvas.width,h=canvas.height;
  ctx.drawImage(before,0,0,w,h);
  for(const zone of estateLayers(stage)){
   ctx.save();ctx.beginPath();
   for(const [x,y,rw,rh]of zone.rects)ctx.rect(x*w,y*h,rw*w,rh*h);
   ctx.clip();
   for(const [x,y,rw,rh]of zone.exclude||[]){
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(x*w,y*h,rw*w,rh*h);ctx.clip('evenodd');
   }
   ctx.drawImage(after,0,0,w,h);ctx.restore();
  }
  if(stage>=4)root.append(el('div',{class:'estate-water','aria-hidden':'true'},...Array.from({length:3},(_,i)=>el('i',{style:`--ripple-delay:${i*.7}s`}))));
  if(stage>=5)for(const [x,y]of [[39,49],[61,49],[33,77],[67,77]])root.append(el('i',{class:'estate-lamp',style:`left:${x}%;top:${y}%`,'aria-hidden':'true'}));
  root.dataset.render='ready';
 }).catch(()=>{
  if(!root.isConnected)return;
  root.innerHTML=gardenScene(stage);root.dataset.render='fallback';
 });
 return root;
}
