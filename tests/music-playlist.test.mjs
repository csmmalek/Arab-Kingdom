import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createMusicPlaylist} from '../js/core/music-playlist.js';
import {GAMEPLAY_MUSIC} from '../js/config/gameplay-music.js';
test('four music tracks play once per shuffle bag with no boundary repeat',()=>{
 for(const random of [()=>0,()=>.999,Math.random]){
 const p=createMusicPlaylist(['a','b','c','d'],random);let previous=null;
 for(let n=0;n<100;n++){const bag=Array.from({length:4},()=>p.next());assert.equal(new Set(bag).size,4);assert.notEqual(bag[0],previous);previous=bag.at(-1);}
 }
 assert.equal(createMusicPlaylist([]).next(),null);assert.equal(createMusicPlaylist(['one']).next(),'one');
});
test('all four bundled tracks have source hashes and explicit attribution',()=>{
 const root=new URL('../assets/audio/gameplay-music/',import.meta.url),m=JSON.parse(readFileSync(new URL('manifest.json',root)));
 assert.equal(GAMEPLAY_MUSIC.length,4);assert.equal(m.files.length,4);
 for(const track of m.files){const b=readFileSync(new URL(track.file,root));assert.equal(b.length,track.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),track.sha256);assert.equal(track.author,'Kevin MacLeod');assert.equal(track.license,'CC-BY-3.0');assert.ok(GAMEPLAY_MUSIC.some(t=>t.url.endsWith('/'+track.file)));}
 const credits=readFileSync(new URL('CREDITS.md',root),'utf8');assert.match(credits,/creativecommons.org\/licenses\/by\/3.0/);for(const t of GAMEPLAY_MUSIC)assert.ok(credits.includes(t.title));
});
