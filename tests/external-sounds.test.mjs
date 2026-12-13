import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {SOUNDS} from '../js/config/sounds.js';
import {AUDIO_MIX} from '../js/config/audio-mix.js';
const root=new URL('../assets/audio/ion-sound/',import.meta.url);
test('every active SFX is a bundled external recording with pinned checksum and source',()=>{
 const m=JSON.parse(readFileSync(new URL('manifest.json',root)));
 for(const [name,path] of Object.entries(SOUNDS)){
  if(name==='music')continue;
  if(name==='win'){const b=readFileSync(new URL('../assets/audio/victory/fanfare.ogg',import.meta.url));assert.equal(b.subarray(0,4).toString(),'OggS');const source=JSON.parse(readFileSync(new URL('../assets/audio/victory/source.json',import.meta.url)));assert.equal(createHash('sha256').update(b).digest('hex'),source.sha256);continue;}
  assert.ok(path.startsWith('assets/audio/ion-sound/'),name);
  const file=path.split('/').at(-1),entry=m.files.find(x=>x.file===file);assert.ok(entry,name);
  const bytes=readFileSync(new URL(file,root));assert.equal(bytes.length,entry.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
  assert.ok(bytes.length>1000);assert.match(entry.source,/^https:\/\/github.com\//);
 }
 assert.match(readFileSync(new URL('LICENSE.md',root),'utf8'),/Denis Ineshin/);
 assert.equal(SOUNDS.music,'assets/audio/Winter_season.mp3');
});
test('short external one-shots are not used as a fake seamless rotor loop',()=>assert.equal(AUDIO_MIX.propellerLoop.loop,false));
