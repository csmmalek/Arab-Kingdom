import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {excludedWebPath} from '../tools/web-package-policy.mjs';
const root='unity/ArabKingdom/';
test('Unity migration pins editor and keeps native sources outside web packages',()=>{assert.match(fs.readFileSync(root+'ProjectSettings/ProjectVersion.txt','utf8'),/2022\.3\.36f1/);assert.equal(excludedWebPath('unity/ArabKingdom/Assets/ArabKingdom/Runtime/MatchBoard.cs'),true);const packages=JSON.parse(fs.readFileSync(root+'Packages/manifest.json'));assert.equal(packages.dependencies['com.unity.ugui'],'1.0.0');});
test('Unity prototype copies only attributed CC0 pieces without changing bytes',()=>{for(const name of ['lion','crown','diamond','hexagon','pearl'])assert.deepEqual(fs.readFileSync(root+`Assets/ArabKingdom/Resources/Pieces/${name}.png`),fs.readFileSync(`assets/pieces-kenney/${name}.png`));assert.deepEqual(fs.readFileSync(root+'Assets/ArabKingdom/Resources/Pieces/LICENSE.md'),fs.readFileSync('assets/pieces-kenney/LICENSE.md'));});
test('Unity migration states unrun engine tests and unimplemented cloud migration explicitly',()=>{const doc=fs.readFileSync('unity/README.ar.md','utf8');assert.match(doc,/لم تُشغّل/);assert.match(doc,/لا يقرأ أو يكتب حفظ الويب/);assert.ok(fs.existsSync(root+'Assets/ArabKingdom/Tests/EditMode/MatchBoardTests.cs'));});
