const SHELL_NAME = __SHELL_NAME__;
const SHELL_URLS = __SHELL_URLS__;
const OFFLINE_PAGE = __OFFLINE_PAGE__;
const OFFLINE_ROUTE = __OFFLINE_ROUTE__;
const shellPaths = new Set(SHELL_URLS);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_NAME);
    try {
      await cache.addAll(SHELL_URLS);
    } catch (error) {
      await caches.delete(SHELL_NAME);
      throw error;
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith('leogid-app-shell-') && key !== SHELL_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => {
      if (url.pathname !== OFFLINE_ROUTE) {
        return Response.redirect(new URL(OFFLINE_ROUTE, self.location.origin).href, 302);
      }
      return (await caches.match(OFFLINE_PAGE, { cacheName: SHELL_NAME })) || Response.error();
    }));
  } else if (shellPaths.has(url.pathname)) {
    event.respondWith((async () =>
      (await caches.match(url.pathname, { cacheName: SHELL_NAME })) || fetch(request)
    )());
  }
});
