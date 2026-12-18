import * as T from '../../js/vendor/three/three.module.min.js';
export class ChestVFXController{
 constructor(scene,{color='#ffd473',count=120,reduced=false}={}){
  this.reduced=reduced;this.count=reduced?0:Math.min(240,count);this.positions=new Float32Array(this.count*3);this.velocities=new Float32Array(this.count*3);this.age=100;this.bursting=false;
  this.geometry=new T.BufferGeometry();this.geometry.setAttribute('position',new T.BufferAttribute(this.positions,3));
  this.material=new T.PointsMaterial({color,size:.038,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending});this.points=new T.Points(this.geometry,this.material);this.points.frustumCulled=false;scene.add(this.points);
  for(let i=0;i<this.count;i++){this.positions[i*3]=(Math.random()-.5)*5;this.positions[i*3+1]=Math.random()*4;this.positions[i*3+2]=(Math.random()-.5)*3;}
  this.rays=new T.Group();scene.add(this.rays);
  const rayMaterial=new T.MeshBasicMaterial({color,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
  for(let i=0;i<8;i++){const ray=new T.Mesh(new T.ConeGeometry(.16,3,3,1,true),rayMaterial);ray.position.y=1.5;ray.rotation.z=(i-3.5)*.18;this.rays.add(ray);}this.rays.position.set(0,.6,-.2);this.rayMaterial=rayMaterial;
 }
 burst(){this.age=0;this.bursting=true;for(let i=0;i<this.count;i++){const j=i*3,a=i*2.39996;this.positions[j]=0;this.positions[j+1]=.8;this.positions[j+2]=0;this.velocities[j]=Math.cos(a)*(1+Math.random()*2);this.velocities[j+1]=1+Math.random()*3;this.velocities[j+2]=Math.sin(a)*(1+Math.random());}}
 update(dt,time,revealed){
  this.age+=dt;
  for(let i=0;i<this.count;i++){const j=i*3;if(this.bursting&&this.age<2){this.positions[j]+=this.velocities[j]*dt;this.positions[j+1]+=this.velocities[j+1]*dt;this.positions[j+2]+=this.velocities[j+2]*dt;this.velocities[j+1]-=dt*2;}else{this.positions[j+1]+=dt*.12;if(this.positions[j+1]>4)this.positions[j+1]=0;}}
  this.geometry.attributes.position.needsUpdate=true;this.material.opacity=this.bursting&&this.age<2?Math.max(.15,1-this.age*.4):.45;
  this.rayMaterial.opacity=revealed && !this.reduced ? .07+Math.sin(time)*.02 : 0;this.rays.rotation.y=time*.15;
 }
 dispose(){this.points.removeFromParent();this.rays.removeFromParent();this.geometry.dispose();this.material.dispose();for(const r of this.rays.children)r.geometry.dispose();this.rayMaterial.dispose();}
}
