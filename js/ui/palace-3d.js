// Real WebGL scene with articulated king. Loaded only on the home screen.
import * as T from '../vendor/three/three.module.min.js';
import { mergeGeometries } from '../vendor/three/BufferGeometryUtils.js';
export function mountPalace(host, kingButton) {
  let renderer;
  try { renderer=new T.WebGLRenderer({alpha:false,antialias:true,powerPreference:'low-power'}); } catch { host.dataset.scene='fallback';return ()=>{}; }
  host.append(renderer.domElement);renderer.domElement.className='palace-webgl';renderer.domElement.setAttribute('aria-label','قصر ثلاثي الأبعاد وملك متحرك');
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
  const scene=new T.Scene();scene.fog=new T.Fog('#adc9dc',34,85);
  const sky=document.createElement('canvas');sky.width=2;sky.height=128;const sc=sky.getContext('2d'),gradient=sc.createLinearGradient(0,0,0,128);gradient.addColorStop(0,'#163657');gradient.addColorStop(.45,'#79b8d6');gradient.addColorStop(.78,'#cce4ec');gradient.addColorStop(1,'#ecede2');sc.fillStyle=gradient;sc.fillRect(0,0,2,128);const skyTex=new T.CanvasTexture(sky);skyTex.colorSpace=T.SRGBColorSpace;scene.background=skyTex;
  const camera=new T.PerspectiveCamera(39,1,.1,130);camera.position.set(6.2,8.8,30);const focus=new T.Vector3(0,4.8,-2.3);camera.lookAt(focus);
  scene.add(new T.HemisphereLight('#e5f9ff','#4f6891',1.15));
  const sun=new T.DirectionalLight('#fff2d4',3.5);sun.position.set(-12,20,14);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-14,right:14,top:16,bottom:-9,near:.5,far:65});sun.shadow.bias=-.0007;sun.shadow.normalBias=.025;scene.add(sun);
  const rim=new T.DirectionalLight('#8cdaff',1.9);rim.position.set(10,9,-10);scene.add(rim);
  const materialCache=new Map();
  const mat=(color,extra={})=>{const key=color+JSON.stringify(extra);if(!materialCache.has(key))materialCache.set(key,new T.MeshStandardMaterial({color,roughness:.72,metalness:.03,...extra}));return materialCache.get(key);};
  const m={wall:mat('#a1bdc7'),edge:mat('#d4e8eb'),stone:mat('#cbe7ec'),snow:mat('#f0faff'),roof:mat('#286d82',{metalness:.25,roughness:.3}),gold:mat('#d6a54b',{metalness:.7,roughness:.24}),dark:mat('#12354e'),window:mat('#fcd18b',{emissive:'#ffa73e',emissiveIntensity:.65}),blueGlass:mat('#75dfff',{metalness:.3,roughness:.15,emissive:'#239ac2',emissiveIntensity:.15}),wood:mat('#785842')};
  const wallCanvas=document.createElement('canvas');wallCanvas.width=wallCanvas.height=512;const wc=wallCanvas.getContext('2d');wc.fillStyle='#e8eef0';wc.fillRect(0,0,512,512);
  for(let row=0;row<12;row++)for(let col=-1;col<7;col++){const x=col*86+(row%2?43:0),y=row*43;const shade=215+((row*17+col*13)%18);wc.fillStyle=`rgb(${shade},${shade+5},${Math.min(255,shade+9)})`;wc.fillRect(x+1,y+1,84,41);wc.strokeStyle='#9aaeb733';wc.lineWidth=1;wc.strokeRect(x+1,y+1,84,41);}
  const wallTex=new T.CanvasTexture(wallCanvas);wallTex.colorSpace=T.SRGBColorSpace;wallTex.anisotropy=renderer.capabilities.getMaxAnisotropy();m.wall.map=wallTex;m.wall.bumpMap=wallTex;m.wall.bumpScale=.035;
  function mesh(geo,material,parent=scene,x=0,y=0,z=0){const a=new T.Mesh(geo,material);a.position.set(x,y,z);a.castShadow=true;a.receiveShadow=true;parent.add(a);return a;}
  const box=(w,h,d,material,parent,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),material,parent,x,y,z);
  const sphere=(r,material,parent,x,y,z,sx=1,sy=1,sz=1)=>{const a=mesh(new T.SphereGeometry(r,24,16),material,parent,x,y,z);a.scale.set(sx,sy,sz);return a;};
  function ring(radius,tube,material,parent,x,y,z){const a=mesh(new T.TorusGeometry(radius,tube,8,40),material,parent,x,y,z);a.rotation.x=Math.PI/2;return a;}
  function cylinder(rt,rb,h,material,parent,x,y,z,segments=32){return mesh(new T.CylinderGeometry(rt,rb,h,segments),material,parent,x,y,z);}
  function arch(w,h,depth,material,parent,x,y,z){const s=new T.Shape(),r=w/2,bottom=-h/2,shoulder=h/2-r;s.moveTo(-r,bottom);s.lineTo(r,bottom);s.lineTo(r,shoulder);s.absarc(0,shoulder,r,0,Math.PI,false);s.lineTo(-r,bottom);const a=mesh(new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:.035,bevelSize:.04,bevelSegments:2,curveSegments:20}),material,parent,x,y,z);return a;}
  const ground=mesh(new T.PlaneGeometry(180,180),mat('#d6eaf1'),scene,0,-.12,0);ground.rotation.x=-Math.PI/2;
  // Terraces, broad stairs and inset processional path make depth legible on a portrait screen.
  const palace=new T.Group();palace.position.z=-6;scene.add(palace);
  box(15,.7,8,m.wall,palace,0,.15,0);box(15.3,.18,8.2,m.snow,palace,0,.59,0);
  for(let i=0;i<5;i++){box(7.2+i*.7,.15,1.1,m.stone,palace,0,.51-i*.14,4.5+i*.9);}
  const path=box(4,.035,28,mat('#9fbec8',{roughness:.4}),scene,0,-.07,7);path.receiveShadow=true;
  for(let i=0;i<12;i++){box(3.9,.012,.025,m.edge,scene,0,-.043,-.5+i*1.9);}
  box(8.8,5.2,4.6,m.wall,palace,0,3.1,0);box(9.2,.23,4.9,m.snow,palace,0,5.8,0);
  box(4.3,7.8,4,m.wall,palace,0,4.6,-.3);box(4.65,.22,4.35,m.edge,palace,0,8.65,-.3);
  const mainRoof=mesh(new T.ConeGeometry(3.45,3.4,4),m.roof,palace,0,10.45,-.3);mainRoof.rotation.y=Math.PI/4;
  const roofSnow=mesh(new T.ConeGeometry(.73,.66,4),m.snow,palace,0,11.95,-.3);roofSnow.rotation.y=Math.PI/4;
  cylinder(.08,.11,1.3,m.gold,palace,0,12.3,-.3);sphere(.15,m.gold,palace,0,13.0,-.3);
  function window(parent,x,y,z,w=.62,h=1.28){arch(w+.18,h+.15,.09,m.edge,parent,x,y,z);arch(w,h,.025,m.window,parent,x,y,z+.11);box(.055,h-.07,.05,m.gold,parent,x,y-.05,z+.16);box(w,.045,.05,m.gold,parent,x,y+.08,z+.16);}
  function tower(x,z,h,r){const g=new T.Group();g.position.set(x,0,z);palace.add(g);cylinder(r,r*1.06,h,m.wall,g,0,h/2+.55,0);ring(r+.04,.09,m.edge,g,0,h*.35+.55,0);ring(r+.05,.12,m.edge,g,0,h+.5,0);cylinder(r*1.13,r*1.13,.18,m.snow,g,0,h+.65,0);const cap=mesh(new T.ConeGeometry(r*1.27,2.65,40),m.roof,g,0,h+1.95,0);cap.receiveShadow=true;cylinder(.03,.05,.8,m.gold,g,0,h+3.5,0);sphere(.09,m.gold,g,0,h+3.94,0);const snowCap=mesh(new T.ConeGeometry(r*.53,.9,32),m.snow,g,0,h+2.95,0);window(g,0,h*.69,r*.99,.5,1.15);window(g,0,h*.29,r*.99,.46,1.05);for(let k=0;k<8;k++){const a=k*Math.PI/4;box(.3,.42,.35,m.edge,g,Math.sin(a)*r,h+.8,Math.cos(a)*r);}return g;}
  tower(-5.5,1.1,6.4,1.05);tower(5.5,1.1,6.4,1.05);tower(-3.7,-2.2,9,.8);tower(3.7,-2.2,9,.8);
  // Buttresses, moldings, a true arched portal and warm windows, rather than a flat facade.
  for(const x of[-3.8,-2.7,2.7,3.8]){box(.32,4.8,.4,m.edge,palace,x,3,2.48);window(palace,x,4.5,2.4,.55,1.15);}
  arch(3.05,4.15,.24,m.edge,palace,0,2.72,2.03);arch(2.5,3.65,.1,m.dark,palace,0,2.59,2.31);arch(2.13,3.3,.04,m.wood,palace,0,2.5,2.45);box(.07,2.6,.1,m.gold,palace,0,2.15,2.55);sphere(.065,m.gold,palace,-.18,2.15,2.62);sphere(.065,m.gold,palace,.18,2.15,2.62);
  window(palace,0,6.35,1.76,1.2,1.8);window(palace,-1.35,7.1,1.76,.5,1.1);window(palace,1.35,7.1,1.76,.5,1.1);
  // Snow shelves and banners frame the entrance.
  for(const x of[-1.8,1.8]){cylinder(.045,.045,2.7,m.gold,palace,x,5.6,2.6);const banner=box(.65,1.45,.04,mat('#254c82'),palace,x+.27,5.4,2.62);box(.52,.08,.07,m.gold,banner,0,-.53,.04);sphere(.13,m.gold,banner,0,.05,.04);}
  for(const x of[-6.5,6.5]){for(let i=0;i<3;i++){const z=3+i*4;const tree=new T.Group();tree.position.set(x+i*.1,0,z);scene.add(tree);cylinder(.12,.18,1,m.wood,tree,0,.4,0);for(let j=0;j<3;j++){mesh(new T.ConeGeometry(1.0-j*.2,1.6,10),j%2?m.snow:mat('#3a7886'),tree,0,1.2+j*.75,0);mesh(new T.ConeGeometry(.92-j*.2,.75,10),m.snow,tree,0,1.7+j*.75,0);}}}
  for(const x of[-2.4,2.4]){for(const z of[2,8]){cylinder(.065,.1,2.15,m.dark,scene,x,1,z);box(.4,.6,.4,m.window,scene,x,2.1,z);mesh(new T.ConeGeometry(.36,.3,4),m.gold,scene,x,2.56,z);}}
  // Articulated king: shoulder/elbow/neck joints, eyelids and a deforming cape.
  const skin=mat('#dba675'),skinLight=mat('#efbd8a'),velvet=mat('#245193'),navy=mat('#152b5d'),fur=mat('#f0f5f4'),boot=mat('#172839'),eyeMat=mat('#132b3f'),white=mat('#fffaf0'),red=mat('#b63a55');
  const king=new T.Group();king.position.set(2.35,.6,.7);king.rotation.y=-.14;king.scale.setScalar(1.35);scene.add(king);
  sphere(.45,boot,king,-.34,.18,.2,1,.55,1.5);sphere(.45,boot,king,.34,.18,.2,1,.55,1.5);
  cylinder(.25,.22,.75,navy,king,-.32,.65,0);cylinder(.25,.22,.75,navy,king,.32,.65,0);
  const body=new T.Group();body.position.y=1.1;king.add(body);sphere(.85,velvet,body,0,.68,0,1,1.18,.7);ring(.73,.075,m.gold,body,0,.5,0);box(.25,.22,.13,m.gold,body,0,.51,.58);box(.12,.1,.02,m.blueGlass,body,0,.51,.66);
  for(let i=0;i<4;i++)sphere(.045,m.gold,body,.04,.86+i*.19,.57);
  for(const x of[-.36,.36])sphere(.15,fur,body,x,1.28,.31,2.3,.75,1.25);
  const capeGeo=new T.PlaneGeometry(1.9,1.9,10,10);const cape=mesh(capeGeo,new T.MeshStandardMaterial({color:'#192f69',side:T.DoubleSide,roughness:.95}),body,0,.49,-.45);cape.rotation.x=.16;const capeBase=Float32Array.from(capeGeo.attributes.position.array);
  const neck=new T.Group();neck.position.set(0,1.38,.04);body.add(neck);
  sphere(.61,skin,neck,0,.52,0,1,1.08,.85);sphere(.15,skinLight,neck,-.59,.48,.01,.62,1,.72);sphere(.15,skinLight,neck,.59,.48,.01,.62,1,.72);
  // Beard lobes and moustache follow the neck joint, not the entire card image.
  sphere(.53,fur,neck,0,.17,.24,1,1.02,.64);for(let i=0;i<5;i++)sphere(.18,fur,neck,(i-2)*.16,.0+Math.abs(i-2)*.055,.41,.85,1.4,.55);
  const mouth=mesh(new T.TorusGeometry(.17,.035,8,24,Math.PI),red,neck,0,.32,.52);mouth.rotation.z=Math.PI;
  sphere(.2,skinLight,neck,0,.53,.52,.62,.7,.8);
  sphere(.23,fur,neck,-.19,.38,.49,1.13,.36,.52).rotation.z=.15;sphere(.23,fur,neck,.19,.38,.49,1.13,.36,.52).rotation.z=-.15;
  const eyes=[];for(const x of[-.22,.22]){const g=new T.Group();g.position.set(x,.73,.44);neck.add(g);sphere(.125,white,g,0,0,0,1,1,.45);sphere(.062,eyeMat,g,0,-.005,.05,.72,1,.5);sphere(.022,white,g,-.012,.018,.078);const lid=sphere(.13,skin,g,0,.145,0,1,.15,.5);eyes.push({g,lid});sphere(.16,fur,neck,x,.94,.39,1.2,.23,.53).rotation.z=x<0?.12:-.12;}
  const crown=new T.Group();crown.position.y=1.1;neck.add(crown);cylinder(.53,.53,.19,m.gold,crown,0,0,0);ring(.53,.045,m.gold,crown,0,-.075,0);
  for(let i=0;i<7;i++){const a=i/7*Math.PI*2,x=Math.sin(a)*.48,z=Math.cos(a)*.48;mesh(new T.ConeGeometry(.11,.4,5),m.gold,crown,x,.24,z);sphere(.07,m.gold,crown,x,.46,z);sphere(.065,i%2?m.blueGlass:red,crown,x,.02,z*1.1);}
  function arm(side){const shoulder=new T.Group();shoulder.position.set(side*.72,1.1,0);body.add(shoulder);sphere(.3,fur,shoulder,0,0,0,1,.55,1);cylinder(.25,.2,.64,velvet,shoulder,0,-.31,0);const elbow=new T.Group();elbow.position.y=-.62;shoulder.add(elbow);cylinder(.19,.15,.5,velvet,elbow,0,-.2,0);ring(.16,.055,m.gold,elbow,0,-.4,0);const hand=new T.Group();hand.position.y=-.54;elbow.add(hand);sphere(.18,skinLight,hand,0,0,0,.85,1.1,.5);for(let i=0;i<4;i++)sphere(.045,skinLight,hand,(i-1.5)*.068,-.17,0,.8,2.2,.8);sphere(.065,skin,hand,side*.14,-.01,.01,1,1.5,1);return{shoulder,elbow,hand};}
  const left=arm(-1),right=arm(1);left.shoulder.rotation.z=-.2;left.elbow.rotation.x=-.55;
  const sceptre=new T.Group();sceptre.position.set(-1.05,.2,.45);king.add(sceptre);cylinder(.045,.045,2.4,m.gold,sceptre,0,1.3,0);sphere(.16,m.gold,sceptre,0,2.53,0);mesh(new T.OctahedronGeometry(.23),m.blueGlass,sceptre,0,2.83,0);
  // Bake static architecture by material; moving king remains genuinely articulated.
  scene.updateMatrixWorld(true);const rigMeshes=new Set();king.traverse(o=>rigMeshes.add(o));const batches=new Map(),originals=[];
  scene.traverse(o=>{if(!o.isMesh||rigMeshes.has(o))return;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);const key=o.material.uuid;if(!batches.has(key))batches.set(key,{material:o.material,parts:[]});batches.get(key).parts.push(g);originals.push(o);});
  for(const o of originals){o.removeFromParent();o.geometry.dispose();}
  for(const {material,parts}of batches.values()){const geometry=mergeGeometries(parts);if(geometry){const batch=new T.Mesh(geometry,material);batch.castShadow=true;batch.receiveShadow=true;scene.add(batch);}parts.forEach(g=>g.dispose());}
  const snowCount=95,snowPositions=new Float32Array(snowCount*3);for(let i=0;i<snowCount;i++){snowPositions[i*3]=(Math.sin(i*127.1)*.5+.5)*28-14;snowPositions[i*3+1]=(i*1.73)%19;snowPositions[i*3+2]=(Math.cos(i*93.7)*.5+.5)*25-12;}
  const snowGeo=new T.BufferGeometry();snowGeo.setAttribute('position',new T.BufferAttribute(snowPositions,3));const snowMat=new T.PointsMaterial({color:'#eefaff',size:.055,transparent:true,opacity:.7,depthWrite:false});scene.add(new T.Points(snowGeo,snowMat));
  let disposed=false,raf=0,previous=0,waveUntil=0,look=0,lookTarget=0,lastDraw=0,frames=0,waveBlend=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resize(){const r=host.getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();}
  const ro=new ResizeObserver(resize);ro.observe(host);resize();
  function wave(){waveUntil=performance.now()+2600;}
  function pointer(event){const r=host.getBoundingClientRect();lookTarget=((event.clientX-r.left)/r.width-.5)*.25;}
  const interactionSurface=host.closest('.screen')||host.parentElement;
  kingButton?.addEventListener('click',wave);interactionSurface?.addEventListener('pointermove',pointer,{passive:true});
  let visible=true;const observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;});observer.observe(host);
  function loop(now){if(disposed)return;if(!host.isConnected){dispose();return;}raf=requestAnimationFrame(loop);if(document.hidden||!visible)return;if(now-lastDraw<(reduced?1000:1000/40))return;const dt=Math.min(.05,(now-(previous||now))/1000);previous=now;lastDraw=now;const t=now/1000;look+=(lookTarget-look)*.08;
    if(!reduced){const greeting=now<waveUntil;waveBlend+=((greeting?1:0)-waveBlend)*Math.min(1,dt*8);body.position.y=1.1+Math.sin(t*1.9)*.014;neck.rotation.y=look+Math.sin(t*.65)*.055;neck.rotation.z=Math.sin(t*.9)*.018;neck.rotation.x=greeting?Math.sin(t*3)*.035:Math.sin(t*1.4)*.015;
      right.shoulder.rotation.z=.16+waveBlend*2.55+Math.sin(t*1.1)*.04*(1-waveBlend);right.shoulder.rotation.x=-.06-waveBlend*.06;right.elbow.rotation.z=-.14*(1-waveBlend)+Math.sin(t*10)*.25*waveBlend;right.hand.rotation.z=Math.sin(t*10)*.13*waveBlend;
      const blink=Math.pow(Math.max(0,Math.cos(t*1.1)),65);eyes.forEach(e=>{e.g.scale.y=1-blink*.88;});
      const a=capeGeo.attributes.position;for(let i=0;i<a.count;i++){const x=capeBase[i*3],y=capeBase[i*3+1];a.setZ(i,capeBase[i*3+2]+Math.sin(t*2+x*3)*(1-(y+.95)/1.9)*.07);}a.needsUpdate=true;
      for(let i=0;i<snowCount;i++){snowPositions[i*3+1]-=dt*(.25+i%4*.12);snowPositions[i*3]+=Math.sin(t*.5+i)*dt*.025;if(snowPositions[i*3+1]<0)snowPositions[i*3+1]=19;}snowGeo.attributes.position.needsUpdate=true;
    }
    renderer.render(scene,camera);frames++;host.dataset.scene='ready';host.dataset.frames=String(frames);
  }
  function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);ro.disconnect();observer.disconnect();kingButton?.removeEventListener('click',wave);interactionSurface?.removeEventListener('pointermove',pointer);const geometries=new Set(),materials=new Set();scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(v=>materials.add(v));});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());skyTex.dispose();wallTex.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();host.dataset.scene='disposed';}
  raf=requestAnimationFrame(loop);host.palaceScene={dispose,wave,get frameCount(){return frames;},get waving(){return performance.now()<waveUntil;},get triangles(){return renderer.info.render.triangles;},get drawCalls(){return renderer.info.render.calls;},get rigPose(){return {arm:right.shoulder.rotation.z,neck:neck.rotation.y,eyes:eyes[0].g.scale.y};}};
  return dispose;
}
