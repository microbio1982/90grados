const CACHE_NAME = '90-grados-v26';
const ASSETS = [
  './',
  'index.html',
  'styles.css',
  '90g-theme-estilizado.css',
  '90g-theme-init.js',
  'app.js',
  'precios-90g.js',
  './cotizador-zonas.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'assets/bg/bg-ingenieria.jpg',
  'assets/bg/bg-albanileria.jpg',
  'assets/bg/bg-tablaroca.jpg',
  'assets/bg/bg-piso.jpg',
  'assets/icons/1797816965377.png',
  'assets/icons/1797816973587.png',
  'assets/icons/1797816978772.png',
  'assets/icons/1797816989801.png',
  'assets/icons/1797816999504.png',
  'assets/icons/1797818066644_2.png',
  'assets/icons/1797818175892.png',
  'assets/icons/1797818641585.png',
  'assets/icons/1797819148850.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE_NAME)
      // Un archivo faltante no debe impedir la instalación completa
      .then((c) => Promise.allSettled(ASSETS.map((a) => c.add(a))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isCoreNetworkFirst(request, url) {
  return (
    request.mode === 'navigate' ||
    request.destination === 'document' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/cotizador-zonas.html') ||
    url.pathname.endsWith('/app.js') ||
    url.pathname.endsWith('/precios-90g.js') ||
    url.pathname.endsWith('/90g-theme-init.js')
  );
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  if (isCoreNetworkFirst(e.request, url)) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
          }
          return res;
        })
        .catch(() =>
          caches
            .match(e.request, { ignoreSearch: true })
            .then((cached) => cached || caches.match('index.html'))
        )
    );
    return;
  }

  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(e.request)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
          }
          return res;
        })
        .catch(() => (e.request.mode === 'navigate' ? caches.match('index.html') : undefined));
    })
  );
});