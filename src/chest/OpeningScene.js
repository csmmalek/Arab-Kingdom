import * as T from '../../js/vendor/three/three.module.min.js';
import {RoomEnvironment} from '../../js/vendor/three/RoomEnvironment.js';
import {AssetManager} from './AssetManager.js';
import {CHEST_PROFILES,RARITIES} from './profiles.js';
import {ChestVFXController} from '../vfx/ChestVFXController.js';
import {CardOpeningManager} from '../cards/CardOpeningManager.js';
import {CHEST_STATES} from './ChestAnimationController.js';
export class OpeningScene{
 constructor(host,{controller,profile='golden',rarity,low=false,reduced=false,isPack=false,onFailure=()=>{}}){
  this.host=host;this.controller=controller;this.dead=false;this.assets=new AssetManager();this.isPack=isPack;this.time=0;this.rise=0;this.frames=[];this.low=low;this.reduced=reduced;
  this.profileId=profile;this.profile=CHEST_PROFILES[profile]||CHEST_PROFILES.golden;this.tier=RARITIES[rarity||this.profile.rarity];
  this.scene=new T.Scene();this.scene.background=new T.Color('#08192f');this.scene.fog=new T.Fog('#08192f',9,19);
  this.camera=new T.PerspectiveCamera(36,1,.05,30);this.camera.position.set(3.7,2.8,6.8);this.camera.lookAt(0,.9,0);
  try{this.renderer=new T.WebGLRenderer({antialias:!low,alpha:false,powerPreference:low?'low-power':'high-performance'});}catch(e){this.assets.dispose();throw e;}
  this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio||1,low?1:1.5));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;
  this.renderer.shadowMap.enabled=!low;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.domElement.setAttribute('aria-label','Arab Kingdom 3D opening');host.append(this.renderer.domElement);
  this.contextLost=e=>{e.preventDefault();if(!this.dead)onFailure(Error('OPENING_CONTEXT_LOST'));};this.renderer.domElement.addEventListener('webglcontextlost',this.contextLost);
  const pmrem=new T.PMREMGenerator(this.renderer),room=new RoomEnvironment();this.env=pmrem.fromScene(room,.06);this.scene.environment=this.env.texture;room.dispose();pmrem.dispose();
  this.scene.add(new T.HemisphereLight('#d4e9ff','#2d2143',2));
  const key=new T.DirectionalLight('#fff1d0',4);key.position.set(-3,5,4);key.castShadow=!low;key.shadow.mapSize.set(512,512);key.shadow.camera.left=-4;key.shadow.camera.right=4;key.shadow.camera.top=4;key.shadow.camera.bottom=-4;key.shadow.normalBias=.03;this.scene.add(key);
  const rim=new T.DirectionalLight(this.tier.color,3);rim.position.set(3,3,-3);this.scene.add(rim);
  this.magic=new T.PointLight(this.tier.color,0,7,2);this.magic.position.set(0,1,0);this.scene.add(this.magic);
  this.stage=new T.Group();this.scene.add(this.stage);
  const gold=new T.MeshStandardMaterial({color:this.profile.metal,metalness:.8,roughness:.25});
  const pedestal=new T.Mesh(new T.CylinderGeometry(2,2.2,.2,low?32:64),new T.MeshStandardMaterial({color:'#193952',metalness:.55,roughness:.4}));pedestal.position.y=-.18;pedestal.receiveShadow=true;this.stage.add(pedestal);
  for(const r of [1.8,2]){const ring=new T.Mesh(new T.TorusGeometry(r,.024,6,80),gold);ring.rotation.x=-Math.PI/2;ring.position.y=-.07;this.stage.add(ring);}
  for(let i=0;i<12;i++){const star=new T.Mesh(new T.OctahedronGeometry(.048),gold);star.position.set(Math.cos(i*Math.PI/6)*1.9,-.04,Math.sin(i*Math.PI/6)*1.9);this.stage.add(star);}
  const floor=new T.Mesh(new T.CircleGeometry(15,64),new T.MeshStandardMaterial({color:'#0b2239',roughness:.55,metalness:.25}));floor.rotation.x=-Math.PI/2;floor.position.y=-.3;floor.receiveShadow=true;this.stage.add(floor);
  this.chestGroup=new T.Group();this.scene.add(this.chestGroup);
  this.lock=new T.Group();const lockmat=gold.clone();this.lock.add(new T.Mesh(new T.BoxGeometry(.2,.24,.08),lockmat));const shackle=new T.Mesh(new T.TorusGeometry(.075,.022,8,20,Math.PI),lockmat);shackle.position.y=.12;this.lock.add(shackle);this.lock.position.set(0,.8,1);this.chestGroup.add(this.lock);
  this.cards=new CardOpeningManager(this.scene);this.vfx=new ChestVFXController(this.scene,{color:this.tier.color,count:low?48:this.tier.particles,reduced});
  this.reward=new T.Mesh(new T.CylinderGeometry(.36,.36,.07,32),new T.MeshStandardMaterial({color:'#ffd76e',metalness:.85,roughness:.2}));this.reward.rotation.x=Math.PI/2;this.reward.visible=false;this.scene.add(this.reward);
  this.resize=()=>{const r=host.getBoundingClientRect();if(!r.width||!r.height)return;this.renderer.setSize(r.width,r.height,false);this.camera.aspect=r.width/r.height;this.camera.updateProjectionMatrix();};
  this.observer=new ResizeObserver(this.resize);this.observer.observe(host);this.resize();this.visible=()=>{if(document.hidden){this.controller.pause();this.previous=0;}else{this.controller.resume();this.previous=0;}};document.addEventListener('visibilitychange',this.visible);
 }
 async load(){
  const g=await this.assets.chest(this.profileId);if(this.dead)return;
  this.model=g.scene;
  this.mixer=new T.AnimationMixer(this.model);this.action=this.mixer.clipAction(g.animations.find(a=>a.name==='Chest_Open'));this.action.setLoop(T.LoopOnce,1);this.action.clampWhenFinished=true;this.action.play();this.action.paused=true;this.action.time=0;this.mixer.update(0);this.model.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(this.model),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3()),scale=2.6/Math.max(size.x,size.y,size.z);
  const normalizer=new T.Group();normalizer.scale.setScalar(scale);normalizer.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);normalizer.add(this.model);this.chestGroup.add(normalizer);
  this.model.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;for(const m of Array.isArray(n.material)?n.material:[n.material]){if(!m)continue;const wood=/wood/i.test(m.name);m.color.set(wood?this.profile.body:this.profile.metal);m.metalness=wood?.08:.85;m.roughness=wood?.58:.25;}}});
  this.lock.visible=false;this.lock.removeFromParent();this.lock=this.model.getObjectByName('AKLock')||this.lock;
  this.model.visible=!this.isPack;this.lastState='IDLE';this.raf=requestAnimationFrame(t=>this.tick(t));
 }
 async setCard(url,rarity){this.isCard=true;if(rarity&&RARITIES[rarity]){this.tier=RARITIES[rarity];this.magic.color.set(this.tier.color);this.vfx.material.color.set(this.tier.color);this.vfx.rayMaterial.color.set(this.tier.color);}return this.cards.show(url);}
 setReward(kind){this.isCard=false;this.reward.material.color.set(kind==='gems'?'#76dfff':'#ffd76e');}
 tick(now){
  if(this.dead)return;this.raf=requestAnimationFrame(t=>this.tick(t));if(document.hidden)return;
  if(this.previous&&now-this.previous<(this.low?32:15))return;
  const rawMs=this.previous?now-this.previous:0;const dt=Math.min(.1,rawMs/1000);this.previous=now;this.time+=dt;this.controller.update(dt*1000);
  const state=this.controller.state,index=CHEST_STATES.indexOf(state),revealed=index>=9;
  if(state!==this.lastState){if(['LIGHT_BURST','CELEBRATION'].includes(state))this.vfx.burst();this.lastState=state;}
  const opening=index>5?1:index===5?Math.min(1,this.controller.elapsed/650):0;
  if(this.action){this.action.time=opening*.75;this.mixer.update(0);}
  this.lock.rotation.y=index>=4?Math.min(Math.PI,this.controller.elapsed/200):0;this.lock.visible=index<5;this.lock.position.y=.75+(index===4?this.controller.elapsed/1000:0);
  this.chestGroup.position.y=this.reduced?0:Math.sin(this.time*1.4)*.035;
  this.chestGroup.rotation.z=state==='SHAKE'&&!this.reduced?Math.sin(this.time*55)*.025:0;this.chestGroup.rotation.y=Math.sin(this.time*.4)*.035;
  this.rise=index>8?1:index===8?Math.min(1,this.controller.elapsed/650):0;
  this.cards.update({time:this.time,rise:this.rise,flip:Math.min(1,this.rise*1.4),opening,isPack:this.isPack});
  this.reward.visible=!this.isCard&&this.rise>0;this.reward.position.set(0,.5+this.rise*1.6,.6);this.reward.rotation.y=this.time*.5;
  this.magic.intensity=index>=6?(revealed?3:7)*this.tier.power:state==='CHARGING'?this.controller.elapsed/160:0;
  if(!this.reduced){const target=revealed?6:6.8;this.camera.position.z+=(target-this.camera.position.z)*.04;if(this.tier===RARITIES.MYTHICAL&&revealed)this.camera.position.x=3.7+Math.sin(this.time*.35)*.3;this.camera.lookAt(0,revealed?1.3:.9,0);}
  this.vfx.update(dt,this.time,revealed);this.renderer.render(this.scene,this.camera);if(rawMs>0)this.frames.push(rawMs);if(!this.low&&this.frames.length===24&&this.frames.filter(n=>n>45).length>18){this.low=true;this.renderer.setPixelRatio(1);this.renderer.shadowMap.enabled=false;this.vfx.geometry.setDrawRange(0,Math.min(48,this.vfx.count));this.resize();}if(this.frames.length>240)this.frames.shift();
 }
 stats(){const a=[...this.frames].sort((a,b)=>a-b);return {frames:a.length,medianMs:a[Math.floor(a.length*.5)]||0,p95Ms:a[Math.floor(a.length*.95)]||0,drawCalls:this.renderer.info.render.calls,geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures};}
 dispose(){if(this.dead)return;this.dead=true;cancelAnimationFrame(this.raf);this.observer.disconnect();document.removeEventListener('visibilitychange',this.visible);this.renderer.domElement.removeEventListener('webglcontextlost',this.contextLost);this.mixer?.stopAllAction();if(this.model)this.mixer?.uncacheRoot(this.model);this.vfx.dispose();this.cards.dispose();this.assets.disposeObject(this.scene);this.assets.dispose();this.env.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();}
}
