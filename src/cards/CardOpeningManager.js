import {CardAnimationController} from './CardAnimationController.js';
import * as T from '../../js/vendor/three/three.module.min.js';
export class CardOpeningManager{
 constructor(scene){this.animation=new CardAnimationController();this.scene=scene;this.dead=false;this.epoch=0;this.texture=null;this.card=new T.Group();scene.add(this.card);this.card.visible=false;
  const edge=new T.MeshPhysicalMaterial({color:'#e6bd63',metalness:.8,roughness:.24,clearcoat:1});
  const back=new T.MeshStandardMaterial({color:'#173960',metalness:.55,roughness:.3});
  this.front=new T.MeshPhysicalMaterial({color:'#ffffff',metalness:.08,roughness:.3,clearcoat:1,clearcoatRoughness:.18});
  this.front.onBeforeCompile=shader=>{
    this.shader=shader;shader.uniforms.akTime={value:0};shader.fragmentShader='uniform float akTime;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\nfloat akBand=pow(max(0.0,sin(vViewPosition.x*7.0+vViewPosition.y*5.0+akTime*1.3)),12.0);\nvec3 akHolo=0.5+0.5*cos(vec3(0.0,2.1,4.2)+vViewPosition.y*5.0+akTime);\ngl_FragColor.rgb+=akHolo*akBand*0.14;');
  };
  const plate=new T.Mesh(new T.BoxGeometry(1.22,1.72,.035),[edge,edge,edge,edge,this.front,back]);this.card.add(plate);
  const inner=new T.Mesh(new T.TorusGeometry(.31,.025,8,48),edge);inner.rotation.y=Math.PI;inner.position.z=-.025;this.card.add(inner);this.card.position.set(0,1.2,.65);
  this.pack=new T.Group();scene.add(this.pack);const foil=new T.MeshPhysicalMaterial({color:'#215f8a',metalness:.9,roughness:.24,clearcoat:1});this.pack.add(new T.Mesh(new T.BoxGeometry(1.45,1.85,.14),foil));this.pack.position.y=.9;
  const tear=new T.Shape();tear.moveTo(-.725,.08);tear.lineTo(.725,.08);tear.lineTo(.725,-.06);for(let i=12;i>=0;i--)tear.lineTo(-.725+i*1.45/12,i%2?-.08:-.025);tear.closePath();this.strip=new T.Mesh(new T.ExtrudeGeometry(tear,{depth:.14,bevelEnabled:false}),edge);this.strip.position.y=1;this.pack.add(this.strip);
 }
 async show(url){
  if(!url){this.card.visible=false;return false;}
  this.animation.time=0;const ticket=++this.epoch;this.card.visible=false;this.texture?.dispose();this.texture=null;this.front.map=null;this.front.needsUpdate=true;
  const texture=await new T.TextureLoader().loadAsync(url);texture.colorSpace=T.SRGBColorSpace;
  if(this.dead||ticket!==this.epoch){texture.dispose();return false;}this.texture?.dispose();this.texture=texture;this.front.map=texture;this.front.needsUpdate=true;return true;
 }
 update({time=0,rise=0,flip=1,opening=0,isPack=false}){
  const delta=this.previousTime===undefined?0:Math.max(0,Math.min(.1,time-this.previousTime));this.previousTime=time;if(rise>0)this.animation.update(delta);flip*=this.animation.time;
  if(this.shader)this.shader.uniforms.akTime.value=time;
  this.pack.visible=isPack&&rise<.3;this.strip.position.x=opening*1.8;this.strip.rotation.z=-opening*.8;this.strip.position.y=1+opening*.3;
  this.card.visible=rise>0&&!!this.texture;this.card.position.y=.4+rise*1.2;this.card.rotation.set(Math.sin(time)*.025,Math.PI*(1-flip),Math.sin(time*.7)*.025);this.card.scale.setScalar(.85+rise*.15);
 }
 dispose(){this.dead=true;this.texture?.dispose();for(const root of [this.card,this.pack]){root.removeFromParent();const m=new Set();root.traverse(n=>{n.geometry?.dispose();for(const a of Array.isArray(n.material)?n.material:n.material?[n.material]:[])m.add(a);});for(const a of m)a.dispose();}}
}
