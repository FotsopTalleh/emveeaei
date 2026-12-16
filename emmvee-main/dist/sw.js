// EmmVee service worker: makes the site installable and usable with a weak or missing connection.
// - Pages: network first, falling back to the cached copy (so the shop opens offline).
// - Built assets (/assets/*, hashed names): cache first; a new build has new names.
// - Images: cache first (names are stable), capped so the cache can't grow forever.
// Bump VERSION when this file's caching rules change.
const VERSION = 'v4';
const SHELL = `emmvee-shell-${VERSION}`;
const ASSETS = `emmvee-assets-${VERSION}`;
const IMAGES = `emmvee-images-${VERSION}`;
const MAX_IMAGES = 160;

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then(cache => cache.addAll(['/', '/manifest.webmanifest', '/icons/icon-192-v3.png']))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  const keep = [SHELL, ASSETS, IMAGES];
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('emmvee-') && !keep.includes(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const trim = async (name, max) => {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map(k => cache.delete(k)));
};

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // fonts, WhatsApp, payment gateways: straight to the network

  if (url.pathname.startsWith('/api/')) return; // deliveries API and the test payment page: always live

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(res => {
          if (res.ok && (url.pathname === '/' || url.pathname === '/rider')) {
            const copy = res.clone();
            event.waitUntil(caches.open(SHELL).then(cache => cache.put('/', copy)));
          }
          return res;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        hit =>
          hit ||
          fetch(request).then(res => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(ASSETS).then(cache => cache.put(request, copy));
            }
            return res;
          })
      )
    );
    return;
  }

  if (url.pathname.startsWith('/images/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/brand/')) {
    // Cache first: photos keep their names, so a cached copy is never stale (bump VERSION if one is replaced).
    // Saves mobile data on repeat visits.
    event.respondWith(
      caches.match(request).then(
        hit =>
          hit ||
          fetch(request).then(res => {
            if (res.ok) {
              const copy = res.clone();
              event.waitUntil(caches.open(IMAGES).then(cache => cache.put(request, copy)).then(() => trim(IMAGES, MAX_IMAGES)));
            }
            return res;
          })
      )
    );
  }
});

// Push alerts: new jobs for riders, rider replies for customers. Payload: { title, body, url, tag }.
self.addEventListener('push', event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'emmvee', {
      body: data.body || '',
      tag: data.tag,
      renotify: Boolean(data.tag),
      icon: data.icon || '/icons/icon-192-v3.png',
      badge: '/icons/badge-96-v3.png',
      data: { url: data.url || '/' }
    })
  );
});

// Tapping an alert opens that delivery: reuse an open window on the same page if there is one.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const same = list.find(c => new URL(c.url).pathname === target.pathname);
      if (same) return same.navigate(target.href).then(c => (c || same).focus());
      return self.clients.openWindow(target.href);
    })
  );
});
