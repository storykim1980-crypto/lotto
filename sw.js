/* Service Worker for ミニロト分析ナビ PWA */
const CACHE_NAME = 'miniloto-navi-pwa-v5';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/loto6.html',
  '/loto7.html',
  '/numbers3.html',
  '/numbers4.html',
  '/assets/tokens.css?v=20261229',
  '/assets/quant-engine.css?v=20261228',
  '/assets/quant-engine.js?v=20261228',
  '/assets/app.css?v=20261229',
  '/assets/app.js?v=20261229',
  '/assets/luck.css?v=20261229',
  '/assets/luck.js?v=20261229',
  '/assets/numbers.css?v=20261229',
  '/assets/numbers.js?v=20261229',
  '/assets/loto.css?v=20261229',
  '/assets/loto.js?v=20261229',
  '/assets/fallback-data.js',
  '/assets/numbers-fallback.js',
  '/assets/loto-fallback.js',
  '/assets/subpage.css?v=20261229',
  '/assets/subpage.js?v=20261229',
  '/manifest.json'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS).catch(() => {});
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // Network-first for HTML documents so users always get the latest navigation and pages
  if (e.request.mode === 'navigate' || e.request.destination === 'document' || url.pathname.endsWith('.html') || url.pathname === '/') {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
          }
          return res;
        })
        .catch(() => caches.match(e.request).then((cached) => cached || caches.match('/index.html')))
    );
    return;
  }

  // Stale-while-revalidate for data files
  if (url.pathname.startsWith('/data/')) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  // Cache first for static assets
  e.respondWith(
    caches.match(e.request).then((cached) => {
      return cached || fetch(e.request).then((res) => {
        return res;
      });
    })
  );
});
