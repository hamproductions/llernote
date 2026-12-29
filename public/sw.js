const CACHE = 'llernote-v2';
const BASE = self.registration.scope;
const ASSETS = new URL('assets/', BASE).pathname;

/** The data files carry a new hash after every update, and the copies of the days before would pile up. */
const DATA = /^(static\/.+)\.[\w-]{8}\.json$/;
const dataName = (url) => DATA.exec(new URL(url).pathname.slice(ASSETS.length))?.[1];
const store = async (cache, request, response) => {
  await cache.put(request, response);
  const name = dataName(request.url);
  if (!name) return;
  const older = (await cache.keys()).filter(
    ({ url }) => url !== request.url && dataName(url) === name
  );
  await Promise.all(older.map((entry) => cache.delete(entry)));
};

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('llernote-') && k !== CACHE).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname.startsWith(ASSETS) &&
    /^(chunks|entries|static)\//.test(url.pathname.slice(ASSETS.length))
  ) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request).catch(() => undefined);
        if (response?.status !== 200) {
          const name = dataName(request.url);
          const other = name && (await cache.keys()).find(({ url }) => dataName(url) === name);
          return (other && (await cache.match(other))) || response || Response.error();
        }
        event.waitUntil(store(cache, request, response.clone()));
        return response;
      })
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      try {
        const response = await fetch(request);
        if (response.status === 200) {
          event.waitUntil(cache.put(request, response.clone()));
        }
        return response;
      } catch (error) {
        const cached = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const fallback = await cache.match(BASE);
          if (fallback) return fallback;
        }
        throw error;
      }
    })
  );
});
