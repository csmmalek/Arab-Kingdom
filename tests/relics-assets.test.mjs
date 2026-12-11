import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { SOUNDS } from '../js/config/sounds.js';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('assets/relics/manifest.json', root)));

test('ملفات Relics مطابقة للبصمات والأحجام المسجلة', () => {
  assert.equal(manifest.assets.length, 20);
  assert.match(manifest.revision, /^[a-f0-9]{40}$/);
  for (const asset of manifest.assets) {
    const bytes = readFileSync(new URL(asset.path, root));
    assert.equal(bytes.length, asset.bytes, asset.path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.path);
  }
});
test('كل المؤثرات الافتراضية والموسيقى محلية وقابلة للوصول', () => {
  for (const [name, path] of Object.entries(SOUNDS)) {
    assert.ok(path.startsWith('assets/'), name);
    assert.ok(readFileSync(new URL(path, root)).length > 0, name);
  }
});
test('صيغ مؤثرات الصوت والصور المنقولة سليمة', () => {
  for (const asset of manifest.assets) {
    const bytes = readFileSync(new URL(asset.path, root));
    if (asset.path.endsWith('.wav')) {
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
      assert.equal(bytes.toString('ascii', 8, 12), 'WAVE');
    } else if (asset.path.endsWith('.webp')) {
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    } else {
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    }
  }
});
