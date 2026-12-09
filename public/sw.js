const CACHE_VERSION = 'varban-public-v1';
const APP_SHELL = ['/', '/offline.html', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png'];
const STATIC_PREFIXES = ['/_next/static/', '/assets/', '/icons/'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith('varban-public-') && key !== CACHE_VERSION).map((key) => caches.delete(key))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Network-only APIs may include account, identity, trading or payment data.
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => {
      if (url.pathname === '/') {
        const shell = await caches.match('/');
        if (shell) return shell;
      }
      const cached = await caches.match('/offline.html');
      return cached || Response.error();
    }));
    return;
  }

  if (!STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;
  const cachePromise = caches.open(CACHE_VERSION);
  const updatePromise = cachePromise.then((cache) => fetch(request).then((response) => {
      if (response.ok && response.type === 'basic') void cache.put(request, response.clone());
      return response;
    }));
  event.waitUntil(updatePromise.then(() => undefined).catch(() => undefined));
  event.respondWith(cachePromise.then(async (cache) => (await cache.match(request)) || updatePromise));
});
