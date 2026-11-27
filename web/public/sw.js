// Service worker de NOVA (backlog P3-24): el juego funciona sin conexión una vez cargado.
// Al instalarse guarda la página, el manifiesto, los iconos y los archivos que enlaza index.html (el juego
// compilado por Vite). Después responde desde la caché y, si hay red, la actualiza por detrás.
// Al publicar una versión nueva basta con cambiar VERSION.
const VERSION = 'nova-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './assets/overrides.json'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(CORE);
    // los scripts y estilos compilados que enlaza la página
    const html = await (await fetch('./index.html', { cache: 'no-store' })).text();
    const refs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(m => m[1]);
    await cache.addAll(refs);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { event.waitUntil(net); return hit; }
    const res = await net;
    return res ?? (req.mode === 'navigate' ? (await cache.match('./index.html')) : Response.error());
  })());
});
