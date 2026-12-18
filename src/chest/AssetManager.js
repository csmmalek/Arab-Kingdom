import {GLTFLoader} from '../../js/vendor/three/GLTFLoader.js';
import {MODEL_FILES} from './model-manifest.js';
export class AssetManager{
 constructor(){this.abort=new AbortController();this.dead=false;this.gltf=null;}
 async chest(profile='wooden'){
  const model=MODEL_FILES[profile];if(!model)throw Error('UNKNOWN_CHEST_MODEL');const url=new URL('../../assets/chests/'+model.file,import.meta.url);
  const r=await fetch(url,{signal:this.abort.signal});if(!r.ok)throw Error('CHEST_ASSET_HTTP');const bytes=await r.arrayBuffer();
  if(bytes.byteLength!==model.bytes)throw Error('CHEST_ASSET_SIZE');
  if(globalThis.crypto?.subtle){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');if(hash!==model.sha256)throw Error('CHEST_ASSET_INTEGRITY');}
  const gltf=await new GLTFLoader().parseAsync(bytes,'');this.gltf=gltf;
  if(this.dead){this.disposeObject(gltf.scene);throw Error('OPENING_CLOSED');}
  if(!gltf.animations.some(a=>a.name==='Chest_Open'))throw Error('MISSING_OPEN_CLIP');return gltf;
 }
 disposeObject(root){const geometries=new Set(),materials=new Set(),textures=new Set();root?.traverse(n=>{if(n.geometry)geometries.add(n.geometry);for(const m of Array.isArray(n.material)?n.material:n.material?[n.material]:[]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});for(const t of textures)t.dispose();for(const m of materials)m.dispose();for(const g of geometries)g.dispose();}
 dispose(){this.dead=true;this.abort.abort();if(this.gltf)this.disposeObject(this.gltf.scene);this.gltf=null;}
}
