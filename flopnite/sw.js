const CACHE_NAME = 'flopnite-arena-v5';
const APP_SHELL = [
  './',
  './index.html',
  './css/style.css',
  './js/core.js',
  './js/assets.js',
  './js/game.js',
  './js/leaderboard.js',
  './js/three-scene.js',
  './js/vendor/three.module.min.js',
  './js/vendor/three.core.min.js',
  './js/vendor/THREE-LICENSE.txt',
  './assets/kenney/topdown-shooter/Soldier 1/soldier1_stand.png',
  './assets/kenney/topdown-shooter/Soldier 1/soldier1_gun.png',
  './assets/kenney/topdown-shooter/Tiles/tile_01.png',
  './assets/items/health.png',
  './assets/audio/battle-loop.ogg',
  './assets/audio/menu-loop.ogg',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    try {
      // Network first keeps deployed updates immediate; the cache is the offline fallback.
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      const cached = await caches.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const shell = await caches.match('./index.html');
        if (shell) return shell;
      }
      return new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    }
  })());
});
