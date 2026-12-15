/* Momu Foods service worker (doc 01 S-APP-01, 02). Written by hand, no build tool.
 * - Opens the app with no internet: the app pages come from the cache.
 * - Keeps the last copy of "my orders" and "my profile", so an order and its delivery code can be
 *   seen with a weak signal at the hostel gate. Cleared on log out.
 * - Shows order alerts sent by the server (web push).
 */
const SHELL = 'momu-shell-v1';
const DATA = 'momu-data-v1';
const SHELL_FILES = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== DATA).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Network first; when it fails, the saved copy. Saves good answers. */
async function networkFirst(request, cacheName, fallbackUrl) {
  try {
    const res = await fetch(request);
    if (res.ok) {
      const copy = res.clone();
      caches.open(cacheName).then((c) => c.put(fallbackUrl ?? request, copy));
    }
    return res;
  } catch (e) {
    const hit = await caches.match(fallbackUrl ?? request);
    if (hit) return hit;
    throw e;
  }
}

/** Files with a hash in the name never change: cache first. */
async function cacheFirst(request) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) {
    const copy = res.clone();
    caches.open(SHELL).then((c) => c.put(request, copy));
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin && !url.pathname.startsWith('/v1/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, SHELL, '/index.html'));
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request));
  } else if (/^\/v1\/(orders(\/[\w-]+)?|profile)$/.test(url.pathname)) {
    event.respondWith(networkFirst(request, DATA));
  }
  // Everything else (other API calls, maps, fonts) goes to the network as usual.
});

self.addEventListener('message', (event) => {
  if (event.data === 'logged-out') event.waitUntil(caches.delete(DATA));
});

self.addEventListener('push', (event) => {
  let data = { title: 'Momu Foods', body: '', url: '/orders' };
  try {
    data = { ...data, ...event.data.json() };
  } catch {
    if (event.data) data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      tag: data.url,
      data: { url: data.url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url ?? '/orders';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => new URL(c.url).origin === self.location.origin);
      if (open) return open.focus().then((c) => c.navigate(url));
      return self.clients.openWindow(url);
    }),
  );
});
