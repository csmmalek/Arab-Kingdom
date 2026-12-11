import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AUDIO_MIX } from '../js/config/audio-mix.js';
import { SOUNDS } from '../js/config/sounds.js';
const root=new URL('../assets/audio/designed/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',root)));
test('twenty authored sounds are non-silent, bounded stereo PCM at 44.1kHz',()=>{
 assert.equal(manifest.sounds.length,20);
 for(const sound of manifest.sounds){
  const wav=readFileSync(new URL(sound.name+'.wav',root));
  assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.toString('ascii',8,12),'WAVE');
  assert.equal(wav.readUInt16LE(22),2);assert.equal(wav.readUInt32LE(24),44100);assert.equal(wav.readUInt16LE(34),16);
  let peak=0,sum=0;for(let i=44;i<wav.length;i+=2){const x=wav.readInt16LE(i)/32768;peak=Math.max(peak,Math.abs(x));sum+=x*x;}
  assert.ok(peak>.1&&peak<.9,sound.name);assert.ok(Math.sqrt(sum/((wav.length-44)/2))>.005,sound.name);
 }
});
test('all event sounds have a gain policy and dedicated rotor/electricity voices',()=>{
 for(const name of Object.keys(SOUNDS).filter(k=>k!=='music')){assert.ok(AUDIO_MIX[name],name);assert.ok(AUDIO_MIX[name].gain>0&&AUDIO_MIX[name].gain<1);}
 assert.notEqual(SOUNDS.propellerLoop,SOUNDS.rocket);assert.notEqual(SOUNDS.rocket,SOUNDS.zap);
 assert.equal(AUDIO_MIX.win.priority,true);
});
test('rotor loop has no large sample discontinuity at its boundary',()=>{
 const wav=readFileSync(new URL('propeller-loop.wav',root));
 assert.ok(Math.abs(wav.readInt16LE(44)-wav.readInt16LE(wav.length-4))/32768<.05);
});
