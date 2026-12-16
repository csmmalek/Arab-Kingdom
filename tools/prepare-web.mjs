import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {moduleGraph} from './module-graph.mjs';
const files=moduleGraph();
assert.ok(!files.some(p=>p.startsWith('js/firebase/')||['js/core/backend.js','js/core/firestore.js','js/ui/online.js','js/ui/cloud-client.js'].includes(p)),'Legacy backend reached from application entry');
// Rebuild the generated output from scratch: retired previews/modules must not
// survive incremental packaging and accidentally ship in the next APK.
assert.ok(!fs.existsSync('www')||!fs.lstatSync('www').isSymbolicLink(),'www must be a generated directory, not a symlink');
fs.rmSync('www',{recursive:true,force:true});
fs.mkdirSync('www',{recursive:true});
for(const file of ['index.html','manifest.webmanifest','icy_castle_snowstorm.mp4','Winter_season.mp3'])fs.copyFileSync(file,path.join('www',file));
for(const directory of ['assets','css'])fs.cpSync(directory,path.join('www',directory),{recursive:true});
fs.rmSync('www/assets/cards',{recursive:true,force:true});
// Retired synthesized experiments are not used by SOUNDS and must not ship.
fs.rmSync('www/assets/audio/designed',{recursive:true,force:true});
for(const file of files){const target=path.join('www',file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(file,target);}
fs.mkdirSync('www/js/vendor',{recursive:true});
for(const name of fs.readdirSync('js/vendor').filter(name=>/\.(?:md|txt|LICENSE)$/i.test(name))){fs.copyFileSync(path.join('js/vendor',name),path.join('www/js/vendor',name));}
// No obsolete Firebase credentials/SDK, legacy auth or Netlify transport in the APK.
fs.rmSync('www/js/firebase',{recursive:true,force:true});
console.log(`Packaged ${files.length} runtime modules. Supabase-only backend graph.`);
