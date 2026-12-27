const CACHE_NAME = '90-grados-v14';
const ASSETS = [
  './',
  'index.html',
  'styles.css',
  '90g-theme-estilizado.css',
  '90g-theme-init.js',
  'app.js',
  'precios-90g.js',
  'cotizador-zonas.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'assets/bg/bg-ingenieria.jpg',
  'assets/bg/bg-albanileria.jpg',
  'assets/bg/bg-tablaroca.jpg',
  'assets/bg/bg-piso.jpg',
  './assets/icons/1797816965377.png',
  './assets/icons/1797816973587.png',
  './assets/icons/1797816978772.png',
  './assets/icons/1797816989801.png',
  './assets/icons/1797816999504.png',
  './assets/icons/1797818066644_2.png',
  './assets/icons/1797818175892.png',
  './assets/icons/1797818641585.png',
  './assets/icons/1797819148850.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request).catch(() => caches.match('index.html')))
  );
});
