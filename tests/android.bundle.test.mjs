import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadAppletFirebaseConfig, validateAppletFirebaseConfig } from '../js/firebase/client.js';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);

test('ملف firebase-applet-config.json صالح وخالٍ من الأسرار ومشمول في بناء Android', () => {
  const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/android.yml'), 'utf8');
  assert.match(workflow, /cp\s+[^\n]*firebase-applet-config\.json[^\n]*www\//, 'android.yml must copy firebase-applet-config.json to www/');
  assert.match(workflow, /npm\s+--prefix\s+functions\s+ci/);
  assert.match(workflow, /npm\s+--prefix\s+netlify-server\s+install/);

  const raw = fs.readFileSync(path.join(ROOT, 'firebase-applet-config.json'), 'utf8');
  const cfg = JSON.parse(raw);
  assert.equal(validateAppletFirebaseConfig(cfg), true);

  // Ensure no service-account / admin private key / secret fields exist in client bundle config
  for (const forbidden of ['private_key', 'client_secret', 'adminSdk', 'serviceAccount', 'DATABASE_URL']) {
    assert.equal(Object.hasOwn(cfg, forbidden), false, `Forbidden secret key ${forbidden} found in firebase-applet-config.json`);
  }
  assert.equal(raw.includes('BEGIN PRIVATE KEY'), false);

  // Ensure functions/package-lock.json exists, matches functions/package.json, and is not ignored by .gitignore
  const gitignoreLines = fs
    .readFileSync(path.join(ROOT, '.gitignore'), 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  const hasUnanchoredLockIgnore = gitignoreLines.includes('package-lock.json');
  const hasExplicitUnignore = gitignoreLines.includes('!functions/package-lock.json');
  assert.equal(
    !hasUnanchoredLockIgnore || hasExplicitUnignore,
    true,
    '.gitignore must not ignore functions/package-lock.json (needed for npm --prefix functions ci)',
  );

  const fnPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'functions/package.json'), 'utf8'));
  const fnLock = JSON.parse(fs.readFileSync(path.join(ROOT, 'functions/package-lock.json'), 'utf8'));
  assert.equal(fnLock.lockfileVersion, 3);
  assert.deepEqual(fnLock.packages[''].dependencies, fnPkg.dependencies);
  assert.deepEqual(fnLock.packages[''].devDependencies, fnPkg.devDependencies);
  assert.ok(fnLock.packages['node_modules/firebase'], 'functions/package-lock.json must resolve firebase for emulator tests');
});

test('محاكاة حزمة www لبناء Android وتحميل الإعداد بنجاح عبر loadAppletFirebaseConfig', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ak-www-'));
  try {
    const www = path.join(tmpRoot, 'www');
    fs.mkdirSync(www, { recursive: true });
    for (const dir of ['css', 'js', 'assets']) {
      fs.cpSync(path.join(ROOT, dir), path.join(www, dir), { recursive: true });
    }
    fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(www, 'index.html'));
    fs.copyFileSync(path.join(ROOT, 'manifest.webmanifest'), path.join(www, 'manifest.webmanifest'));
    fs.copyFileSync(path.join(ROOT, 'firebase-applet-config.json'), path.join(www, 'firebase-applet-config.json'));

    assert.equal(fs.existsSync(path.join(www, 'firebase-applet-config.json')), true);

    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const rel = String(url).replace(/^\.?\//, '');
      const full = path.join(www, rel);
      if (!fs.existsSync(full)) {
        return { ok: false, status: 404 };
      }
      return {
        ok: true,
        status: 200,
        async json() {
          return JSON.parse(fs.readFileSync(full, 'utf8'));
        },
      };
    };
    try {
      const loaded = await loadAppletFirebaseConfig();
      assert.ok(loaded, 'loadAppletFirebaseConfig must load bundled firebase-applet-config.json from www');
      assert.equal(loaded.projectId, 'cybernetic-arc-w4cnq');
      assert.equal(loaded.firestoreDatabaseId, 'ai-studio-arabkingdom-7d0a2828-94bd-4185-af4d-40e8ae255b2a');
    } finally {
      globalThis.fetch = origFetch;
    }

    // Syntax-check bundled client JS entry files
    execFileSync(process.execPath, ['--check', path.join(www, 'js/firebase/client.js')], { stdio: 'pipe' });
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
