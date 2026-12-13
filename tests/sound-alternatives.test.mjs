import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {SOUND_ALTERNATIVES} from '../js/config/sound-alternatives.js';
import {SOUNDS} from '../js/config/sounds.js';
test('approved click swap blast and breaking remain unchanged and have no audition override',()=>{
 for(const [key,file] of Object.entries({click:'button_tiny',swap:'tap',blast:'door_bump',crack:'glass',shatter:'light_bulb_breaking'})){
  assert.equal(SOUNDS[key],`assets/audio/ion-sound/${file}.mp3`);assert.equal(SOUND_ALTERNATIVES[key],undefined);
 }
});
test('15 externally downloaded preview candidates have Ogg headers, hashes and pinned provenance',()=>{
 const root=new URL('../assets/audio/alternatives/',import.meta.url),manifest=JSON.parse(readFileSync(new URL('manifest.json',root)));
 assert.equal(Object.keys(SOUND_ALTERNATIVES).length,15);assert.equal(manifest.files.length,15);
 for(const item of manifest.files){const b=readFileSync(new URL(item.file,root));assert.equal(b.subarray(0,4).toString(),'OggS');assert.equal(b.length,item.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),item.sha256);assert.ok(item.source.includes(manifest.commit));if(item.event==='win')assert.equal(SOUND_ALTERNATIVES.win,'assets/audio/victory/fanfare.ogg');else assert.equal(SOUND_ALTERNATIVES[item.event],`assets/audio/alternatives/${item.file}`);}
});
