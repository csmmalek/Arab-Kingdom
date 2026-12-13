import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {moduleGraph} from '../tools/module-graph.mjs';
import {CARD_FILES} from '../js/resources/card-manifest.js';
test('application runtime contains only Supabase backend and catalogs all 72 cloud card assets',()=>{const graph=moduleGraph();assert.ok(graph.includes('js/cloud/client.js'));for(const p of graph){assert.ok(!p.startsWith('js/firebase/'));assert.ok(!['js/ui/online.js','js/ui/cloud-client.js','js/core/backend.js','js/core/firestore.js'].includes(p));const s=fs.readFileSync(p,'utf8');assert.ok(!s.includes('gstatic.com/firebase')&&!s.includes('identitytoolkit.googleapis.com')&&!s.includes('firestore.googleapis.com'),p);}assert.equal(CARD_FILES.length,72);for(const f of CARD_FILES)assert.equal(fs.statSync(f.path).size,f.bytes);});
