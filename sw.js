const CACHE_NAME = 'pokemon-bantso-v42';
const urlsToCache = [
  './',
  'index.html',
  'manifest.json',
  'icon.svg',
  'trainer.svg',
  'sprites/ronny-hamudi.png',
  'sprites/king-ronny.png',
  'sprites/backdrops/kanto.svg',
  'sprites/backdrops/johto.svg',
  'sprites/backdrops/hoenn.svg',
  'sprites/backdrops/sinnoh.svg',
  'sprites/backdrops/unova.svg',
  'sprites/backdrops/kalos.svg',
  'sprites/backdrops/alola.svg',
  'sprites/backdrops/galar.svg',
  'sprites/backdrops/paldea.svg',
  'css/game.css',
  'css/action.css',
  'js/db.js',
  'js/audio.js',
  'js/species.js',
  'js/state.js',
  'js/regions.js',
  'js/time.js',
  'js/persist.js',
  'js/ui.js',
  'js/effects.js',
  'js/battle.js',
  'js/action.js',
  'js/action-capture.js',
  'js/action-physics.js',
  'js/action-effects.js',
  'js/league.js',
  'js/forest.js',
  'js/team.js',
  'js/lore.js',
  'js/menu.js',
  'js/events.js',
  'js/app.js'
];

self.addEventListener('install', event => {
  console.log('[Bantso:SW] Installing — caching', urlsToCache.length, 'files');
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(urlsToCache).catch(err => {
        console.warn('[Bantso:SW] Some files failed to cache:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  console.log('[Bantso:SW] Activating — cleaning old caches');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames
          .filter(name => name !== CACHE_NAME)
          .map(name => {
            console.log('[Bantso:SW] Deleting old cache:', name);
            return caches.delete(name);
          })
      );
    })
  );
  self.clients.claim();
});

// Fetch app code from the server first so local edits and releases are visible.
// Cached assets remain available when the device is offline.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' }).then(response => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)));
      }
      return response;
    }).catch(() => caches.match(event.request).then(cached => cached || Response.error()))
  );
});
