// ترازبان — Service Worker
// Caches the app shell (this HTML file + icons + manifest) so the app opens
// without internet after the first successful visit. Also opportunistically
// caches the CDN libraries (sql.js, xlsx.js, bootstrap icons) the app loads,
// so SQLite/Excel features keep working offline too.
const CACHE_NAME = 'tarazban-cache-v1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch((e) => console.error('SW install cache failed', e))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) {
        // Cache-first for anything we already have (app shell + previously
        // fetched CDN libraries) — this is what makes offline use work.
        return cached;
      }
      return fetch(req)
        .then((res) => {
          // Only cache successful, cacheable responses (same-origin "basic"
          // or cross-origin "opaque"/"cors" from the CDN libraries).
          if (res && res.ok && (res.type === 'basic' || res.type === 'cors' || res.type === 'opaque')) {
            const resClone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
          }
          return res;
        })
        .catch(() => {
          // Offline and not cached (e.g. first-ever load without internet).
          if (req.mode === 'navigate') return caches.match('./index.html');
          return new Response('', { status: 504, statusText: 'آفلاین و در حافظه موقت موجود نیست' });
        });
    })
  );
});
