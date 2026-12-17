import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('both PR test workflows install the complete test-suite dependencies before npm test',()=>{
 for(const name of ['game-tests','cloud-tests']){
  const source=fs.readFileSync(`.github/workflows/${name}.yml`,'utf8'),run=source.indexOf('      - run: npm test\n');assert.ok(run>0,name);
  for(const prefix of ['functions','netlify-server']){assert.ok(source.indexOf(`npm ci --prefix ${prefix} --no-audit --no-fund`)>0,name);assert.ok(source.indexOf(`npm ci --prefix ${prefix} --no-audit --no-fund`)<run,name);assert.ok(fs.existsSync(`${prefix}/package-lock.json`));}
  assert.doesNotMatch(source,/gradlew|cap add android|prepare:web/);
 }
});
test('game CI watches assets and fixtures consumed by root unit tests',()=>{
 const source=fs.readFileSync('.github/workflows/game-tests.yml','utf8');for(const path of ['assets/**','art-review/**','supabase/**','tools/**','functions/**','netlify-server/**','package.json'])assert.equal(source.split(`- '${path}'`).length-1,2,path);
});
