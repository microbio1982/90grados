/* 90 Grados — Precisión en Obra (Híbrida Beta) | Service Worker */
const CACHE_NAME = '90-grados-hybrid-beta-v11';
const CORE_ASSETS = [
  './',
  './index.html',
  './cotizador-zonas.html',
  './styles.css',
  './90g-theme-estilizado.css',
  './90g-theme-init.js',
  './precios-90g.js',
  './app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './assets/bg/bg-albanileria.jpg',
  './assets/bg/bg-ingenieria.jpg',
  './assets/bg/bg-piso.jpg',
  './assets/bg/bg-tablaroca.jpg',
  './assets/icons/1797816965377.png',
  './assets/icons/1797816973587.png',
  './assets/icons/1797816978772.png',
  './assets/icons/1797816989801.png',
  './assets/icons/1797816999504.png',
  './assets/icons/1797818066644_2.png',
  './assets/icons/1797818175892.png',
  './assets/icons/1797818641585.png',
  './assets/icons/1797819148850.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then((c) => Promise.all(CORE_ASSETS.map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() =>
        caches.match(e.request).then((cached) => {
          if (cached) return cached;
          if (e.request.mode === 'navigate') return caches.match('./index.html');
          return new Response('', { status: 408, statusText: 'Sin conexión' });
        })
      )
  );
});
