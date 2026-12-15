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
  assert.ok(['assets/audio/ion-sound/','assets/audio/refined/','assets/audio/alternatives/','assets/audio/action/','assets/sounds/chest/','assets/sounds/cards/','assets/sounds/ui/'].some(prefix=>path.startsWith(prefix)),name);
  const file=path.split('/').at(-1),folder=path.slice(0,path.lastIndexOf('/')+1),base=new URL('../'+folder,import.meta.url);
  const catalog=folder==='assets/audio/ion-sound/'?m:JSON.parse(readFileSync(new URL('manifest.json',base)));const entry=catalog.files.find(x=>x.file===file);assert.ok(entry,name);
  const bytes=readFileSync(new URL(file,base));assert.equal(bytes.length,entry.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
  assert.ok(bytes.length>1000);assert.match(entry.source,/^https:\/\/github.com\//);
 }
 assert.match(readFileSync(new URL('LICENSE.md',root),'utf8'),/Denis Ineshin/);
 assert.equal(SOUNDS.music,'assets/audio/Winter_season.mp3');
});
test('rotor uses an actual attributed helicopter loop rather than a droplet one-shot',()=>{assert.equal(AUDIO_MIX.propellerLoop.loop,true);assert.equal(SOUNDS.propellerLoop,'assets/audio/action/rotor.mp3');assert.match(readFileSync(new URL('../assets/audio/action/README.md',import.meta.url),'utf8'),/aquinn/);});
