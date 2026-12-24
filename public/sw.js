/* Service worker minimo: cacheia so a casca da interface.
   Nada de API vai para o cache: os dados do Mac tem que ser sempre frescos. */
const CACHE = 'central-do-mac-v3';
const CASCA = ['/', '/manifest.webmanifest', '/icone-192.png', '/icone-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CASCA)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.pathname.startsWith('/api/')) return;           // dados: sempre da rede
  if (url.pathname === '/versao.json') return;            // checagem de versao: sempre fresca
  if (url.origin !== self.location.origin) return;        // agente local: nunca cacheia
  // HTML nunca sai do cache: e ele que carrega os scripts novos
  if (e.request.mode === 'navigate' || (e.request.headers.get('accept') || '').includes('text/html')) return;

  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const copia = r.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copia)).catch(() => {});
        return r;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('/')))
  );
});
