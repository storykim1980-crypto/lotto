/* Service Worker for ミニロト分析ナビ PWA */
const CACHE_NAME = 'miniloto-navi-pwa-v1';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/numbers3.html',
  '/numbers4.html',
  '/loto6.html',
  '/loto7.html',
  '/assets/tokens.css?v=21',
  '/assets/app.css?v=21',
  '/assets/app.js?v=21',
  '/assets/luck.css?v=21',
  '/assets/luck.js?v=21',
  '/assets/numbers.css?v=21',
  '/assets/numbers.js?v=21',
  '/assets/loto.css?v=21',
  '/assets/loto.js?v=21',
  '/assets/hero-visual.jpg?v=21',
  '/assets/fallback-data.js',
  '/assets/numbers-fallback.js',
  '/assets/loto-fallback.js',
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
  // Cache first for app shell
  e.respondWith(
    caches.match(e.request).then((cached) => {
      return cached || fetch(e.request).then((res) => {
        return res;
      });
    })
  );
});
