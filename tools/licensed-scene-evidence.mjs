import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export const SCENE_PATHS=Object.freeze([...['palace','oasis','harbor'].flatMap(id=>['ruined','restored'].map(state=>`assets/estate/${id}-${state}.webp`)),'assets/scenes/palace-home.webp','assets/gameplay/garden-castle.webp']);
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
// Exact file evidence, not a blanket legal certification for the rest of the game.
export function licensedSceneEvidence(){
 const file='assets/scenes/licensed-scenes.json';if(!fs.existsSync(file))return new Map();
 const manifest=JSON.parse(fs.readFileSync(file,'utf8'));
 assert.equal(manifest.kind,'external-CC0-composition');assert.equal(manifest.license,'CC0-1.0');assert.match(manifest.sourceCommit,/^[a-f0-9]{40}$/);
 assert.equal(manifest.licenseEvidence,'art-review/abbasid/UPSTREAM-README.md');assert.match(fs.readFileSync(manifest.licenseEvidence,'utf8'),/CC0 1.0 Universal License/);
 assert.equal(fs.readFileSync('assets/scenes/UPSTREAM-GLITCH-README.md','utf8'),fs.readFileSync(manifest.licenseEvidence,'utf8'));
 assert.deepEqual(manifest.sourceManifests,['art-review/abbasid/manifest.json','art-review/abbasid/extras-manifest.json']);
 for(const source of manifest.sourceManifests){const upstream=JSON.parse(fs.readFileSync(source,'utf8'));assert.equal(upstream.sourceCommit,manifest.sourceCommit);assert.equal(upstream.license,'CC0-1.0');for(const item of upstream.items){assert.ok(item.file.startsWith('art-review/abbasid/parts/'));assert.equal(hash(item.file),item.sha256);assert.ok(item.sourceUrl.startsWith(`https://github.com/tinyspeck/glitch-locations/blob/${manifest.sourceCommit}/source/`));}}
 assert.deepEqual(manifest.outputs.map(x=>x.file).sort(),[...SCENE_PATHS].sort());
 return new Map(manifest.outputs.map(item=>{assert.equal(hash(item.file),item.sha256,item.file);assert.equal(fs.statSync(item.file).size,item.bytes,item.file);return[item.file,{...item,evidence:file}];}));
}
