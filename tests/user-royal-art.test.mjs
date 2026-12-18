import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {inflateSync} from 'node:zlib';
const root='unity/ArabKingdom/Assets/ArabKingdom/Resources/RoyalArt/';
const hash=b=>createHash('sha256').update(b).digest('hex');
function rgba(bytes){
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);assert.equal(bytes[24],8);assert.equal(bytes[25],6);
 const data=[];for(let p=8;p<bytes.length;){const n=bytes.readUInt32BE(p),type=bytes.toString('ascii',p+4,p+8);if(type==='IDAT')data.push(bytes.subarray(p+8,p+8+n));p+=n+12;}
 const raw=inflateSync(Buffer.concat(data)),stride=width*4,output=Buffer.alloc(stride*height);
 const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
 for(let y=0;y<height;y++){const filter=raw[y*(stride+1)];assert.ok(filter<=4);for(let x=0;x<stride;x++){const i=y*stride+x,left=x>=4?output[i-4]:0,up=y?output[i-stride]:0,corner=y&&x>=4?output[i-stride-4]:0;const prediction=[0,left,up,Math.floor((left+up)/2),paeth(left,up,corner)][filter];output[i]=(raw[y*(stride+1)+1+x]+prediction)&255;}}
 return {width,height,pixels:output};
}
test('all user sprite crops retain exact source/output hashes and transparent padding',()=>{
 const manifest=JSON.parse(fs.readFileSync(root+'manifest.json'));assert.equal(manifest.files.length,13);assert.match(manifest.provenance,/not independently verified/);
 for(const f of manifest.files){
  const b=fs.readFileSync(root+f.file);assert.equal(hash(b),f.sha256);assert.equal(b.length,f.bytes);
  assert.equal(hash(fs.readFileSync('art-review/user-royal-gems/sources/'+f.source)),f.sourceSha256);
  const {width,height,pixels}=rgba(b);assert.equal(width,256);assert.equal(height,256);let solid=0,soft=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const a=pixels[(y*width+x)*4+3];if(a===255)solid++;else if(a>0)soft++;if(x<8||y<8||x>=248||y>=248)assert.equal(a,0,`${f.file} touches canvas edge`);}
  assert.ok(solid>1000,`${f.file} lost opaque body`);assert.ok(soft>100,`${f.file} lost antialias/glow`);
 }
});
test('royal art runtime mapping uses supplied sprites and does not invent hammer or TNT mechanics',()=>{
 const ui=fs.readFileSync('unity/ArabKingdom/Assets/ArabKingdom/Runtime/KingdomApp.cs','utf8');assert.match(ui,/VisualCatalog\.GemAsset\(i\)/);assert.match(ui,/VisualCatalog\.PowerAsset/);assert.match(ui,/illustrated\?powerArt/);assert.match(ui,/illustrated\?""/);
 const core=fs.readFileSync('unity/ArabKingdom/Assets/ArabKingdom/Runtime/MatchBoard.cs','utf8');assert.doesNotMatch(core,/enum Power[^\n]*(Hammer|Tnt)/);
 const doc=fs.readFileSync(root+'README.md','utf8');assert.match(doc,/NOT CC0/);assert.match(doc,/NOT implemented gameplay tools/);
});
test('Royal art importer preserves alpha and uses imported sprites before runtime fallback',()=>{const importer=fs.readFileSync('unity/ArabKingdom/Assets/ArabKingdom/Editor/RoyalArtImporter.cs','utf8');assert.match(importer,/TextureImporterType.Sprite/);assert.match(importer,/alphaIsTransparency=true/);assert.match(importer,/mipmapEnabled=false/);assert.match(importer,/TextureImporterCompression.Uncompressed/);const ui=fs.readFileSync('unity/ArabKingdom/Assets/ArabKingdom/Runtime/KingdomApp.cs','utf8');assert.match(ui,/Resources.Load<Sprite>\(path\)/);assert.match(ui,/foreach\(var sprite in generatedSprites\)/);assert.doesNotMatch(ui,/foreach\(var sprite in powerArt\).*Destroy/);});
