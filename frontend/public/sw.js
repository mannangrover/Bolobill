/* BoloBill service worker.
 *
 * Deliberately conservative. This app moves money, so the one thing a cache
 * must never do is show someone a stale balance or a bill that has already
 * been paid.
 *
 * So: the app shell (HTML, JS, CSS, fonts, icons) is cached and served
 * offline, and everything under the API is network-only. If the network is
 * down, the app opens, says so, and refuses to pretend it knows anything —
 * which is the honest behaviour and the safe one.
 */

const VERSION = 'bolobill-v1';
const SHELL = `${VERSION}-shell`;

// Only the entry point is precached. Hashed build assets are picked up on
// first use, which avoids shipping a list that goes stale every build.
const PRECACHE = [
  '/ui/',
  '/ui/index.html',
  '/ui/favicon.svg',
  '/ui/icon-192.svg',
  '/ui/manifest.webmanifest',
];

// Anything here is never served from cache.
const NETWORK_ONLY = [
  '/voice/',
  '/auth/',
  '/bills',
  '/accounts',
  '/approvals',
  '/recurring',
  '/profile',
  '/billers',
  '/health',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      // A missing file must not wedge the install; the app still works online.
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== SHELL).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

function isNetworkOnly(url) {
  return NETWORK_ONLY.some((prefix) => url.pathname.startsWith(prefix));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isNetworkOnly(url)) return;

  // Navigations: network first, so a new build is picked up immediately,
  // falling back to the cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(SHELL).then((cache) => cache.put('/ui/index.html', copy));
          return response;
        })
        .catch(() =>
          caches.match('/ui/index.html').then((cached) => cached || Response.error())
        )
    );
    return;
  }

  // Build assets are content-hashed, so a cache hit is always correct.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(SHELL).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || Response.error());
    })
  );
});
