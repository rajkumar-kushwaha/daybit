const { version, shell, files } = /* BUILD CONFIG */ null;
const cachePrefix = 'daybit-release-';
const cacheName = cachePrefix + version;
const precached = new Set(files.map(([path]) => path));

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // A failed or mismatched download leaves the incumbent worker in control.
    await cache.addAll(files.map(([path, integrity]) =>
      new Request(new URL(path, self.location.origin), { cache: 'reload', integrity }),
    ));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) =>
      (key.startsWith(cachePrefix) || /^daybit-cache-v\d+$/.test(key)) && key !== cacheName,
    ).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const appNavigation = event.request.mode === 'navigate'
    && ['/', '/index.html', '/privacy', '/privacy/', '/terms', '/terms/'].includes(url.pathname);
  if (!appNavigation && !precached.has(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(appNavigation ? shell : url.pathname);
    return cached ?? fetch(event.request);
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

self.addEventListener('push', (event) => {
  let payload;
  try { payload = event.data?.json(); } catch { return; }
  if (payload?.kind !== 'daily-reminder') return;
  event.waitUntil(self.registration.showNotification('DAYBIT', {
    body: 'Time to check in on today’s habits.',
    icon: '/icons/flame-icon-192.png',
    tag: `daybit-daily-reminder-${crypto.randomUUID()}`,
    requireInteraction: true,
    data: { kind: 'daily-reminder' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  if (event.notification.data?.kind !== 'daily-reminder') return;
  event.notification.close();
  event.waitUntil(self.clients.openWindow(new URL('/?tab=today', self.location.origin).href));
});
