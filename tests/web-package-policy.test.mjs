import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import{moduleGraph}from'../tools/module-graph.mjs';import{WEB_ROOT_FILES,excludedWebPath}from'../tools/web-package-policy.mjs';import{SOUNDS}from'../js/config/sounds.js';import{GAMEPLAY_MUSIC}from'../js/config/gameplay-music.js';
test('sunny package excludes duplicate root music and retired icy videos without deleting sources',()=>{
 assert.deepEqual(WEB_ROOT_FILES,['index.html','manifest.webmanifest']);assert.ok(!moduleGraph().includes('js/ui/weather.js'));
 for(const file of['icy_castle_snowstorm.mp4','assets/icy_castle_snowstorm.mp4','Winter_season.mp3'])assert.ok(fs.existsSync(file));
 assert.ok(excludedWebPath('assets/icy_castle_snowstorm.mp4'));assert.ok(excludedWebPath('assets/hud_elements/king.webp'));assert.ok(excludedWebPath('assets/cards/1.webp'));assert.ok(excludedWebPath('assets/audio/designed/test.wav'));
 assert.ok(!excludedWebPath('assets/audio/Winter_season.mp3'));assert.ok(!excludedWebPath('assets/catalogs/cards-source.json'));
});
test('all configured sound files remain available and allowed in package',()=>{for(const file of [...Object.values(SOUNDS),...GAMEPLAY_MUSIC.map(t=>t.url)]){assert.ok(fs.existsSync(file),file);assert.ok(!excludedWebPath(file),file);}});
test('runtime modules and HTML do not refer to excluded duplicate media',()=>{for(const file of [...moduleGraph(),'index.html']){const source=fs.readFileSync(file,'utf8');assert.ok(!source.includes('icy_castle_snowstorm.mp4'),file);assert.ok(!/['"`]Winter_season\.mp3['"`]/.test(source),file);}});

test('unapproved and retired audio auditions are not shipped',()=>{assert.ok(excludedWebPath('assets/audio/victory/success-trumpets.mp3'));assert.ok(excludedWebPath('assets/audio/alternatives/combo.ogg'));for(const file of moduleGraph())assert.ok(!fs.readFileSync(file,'utf8').includes('assets/audio/alternatives/'),file);});
