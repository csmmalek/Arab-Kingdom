import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {moduleGraph} from '../tools/module-graph.mjs';
test('Android build packages the Supabase-only graph, native auth callback and pinned dependencies',()=>{
 const workflow=fs.readFileSync('.github/workflows/android.yml','utf8');
 assert.match(workflow,/node tools\/prepare-web\.mjs/);assert.doesNotMatch(workflow,/cp[^\n]*firebase-applet-config/);assert.match(workflow,/@capacitor\/app@9\.0\.0/);assert.match(workflow,/node tools\/android-auth-link\.mjs/);
 const manifestScript=fs.readFileSync('tools/android-auth-link.mjs','utf8');assert.match(manifestScript,/com\.arabkingdom\.game/);assert.match(manifestScript,/BROWSABLE/);
 const pkg=JSON.parse(fs.readFileSync('package.json'));assert.equal(pkg.dependencies['@capacitor/core'],'9.1.1');assert.equal(pkg.dependencies['@capacitor/app'],'9.0.0');
 const cfg=fs.readFileSync('js/config/supabase.js','utf8');assert.ok(cfg.includes('publishableKey'));assert.ok(!cfg.includes('service_role')&&!cfg.includes('sb_secret_'));
});
test('Android module graph can be copied intact without Firebase modules or configuration',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ak-www-'));try{
  for(const file of moduleGraph()){const target=path.join(tmp,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(file,target);}
  assert.ok(fs.existsSync(path.join(tmp,'js/supabase/client.js')));assert.ok(fs.existsSync(path.join(tmp,'js/vendor/capacitor-app.js')));assert.ok(!fs.existsSync(path.join(tmp,'js/firebase')));assert.ok(!fs.existsSync(path.join(tmp,'firebase-applet-config.json')));
  for(const file of ['js/main.js','js/cloud/client.js','js/ui/screens.js','js/ui/supabase-account.js','js/ui/collection.js'])execFileSync(process.execPath,['--check',path.join(tmp,file)],{stdio:'pipe'});
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
