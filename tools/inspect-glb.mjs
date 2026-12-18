import fs from 'node:fs';
import {createHash} from 'node:crypto';
export function inspectGLB(bytes){
 const b=Buffer.from(bytes);if(b.length<20||b.toString('ascii',0,4)!=='glTF'||b.readUInt32LE(4)!==2||b.readUInt32LE(8)!==b.length)throw Error('INVALID_GLB_HEADER');
 let doc,bin,offset=12;
 while(offset<b.length){if(offset+8>b.length)throw Error('INVALID_GLB_CHUNK');const n=b.readUInt32LE(offset),type=b.readUInt32LE(offset+4);offset+=8;if(offset+n>b.length||n%4)throw Error('INVALID_GLB_CHUNK');const chunk=b.subarray(offset,offset+n);if(type===0x4e4f534a){if(doc)throw Error('DUPLICATE_GLB_JSON');doc=JSON.parse(chunk.toString('utf8').trim());}else if(type===0x004e4942)bin=chunk;offset+=n;}
 if(!doc?.asset||doc.asset.version!=='2.0')throw Error('INVALID_GLTF_DOCUMENT');
 const animations=(doc.animations||[]).map(a=>({name:a.name||'',channels:(a.channels||[]).map(c=>{const s=a.samplers?.[c.sampler],time=doc.accessors?.[s?.input],output=doc.accessors?.[s?.output];if(!s||!time||!output||!doc.nodes?.[c.target?.node])throw Error('INVALID_ANIMATION_CHANNEL');return {node:doc.nodes[c.target.node].name,path:c.target.path,keys:time.count,start:time.min?.[0]??null,end:time.max?.[0]??null};})}));
 return {bytes:b.length,sha256:createHash('sha256').update(b).digest('hex'),binaryBytes:bin?.length||0,nodes:(doc.nodes||[]).map(n=>({name:n.name,mesh:n.mesh,skin:n.skin,translation:n.translation,children:n.children})),meshes:doc.meshes?.length||0,materials:doc.materials||[],images:doc.images||[],animations,externalBuffers:(doc.buffers||[]).filter(v=>v.uri).map(v=>v.uri)};
}
if(process.argv[1]?.endsWith('inspect-glb.mjs'))console.log(JSON.stringify(inspectGLB(fs.readFileSync(process.argv[2])),null,2));
