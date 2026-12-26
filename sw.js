const CACHE_NAME = 'tabkit-v46';
// Only the home page is precached. Pages load styles/scripts with ?v=<hash> URLs and the big libraries
// (xlsx, pdf-lib, cities) only when a tool needs them; both are cached on first use below.
// Precaching them made every first visit download ~570 KB the visitor might never use.
const ASSETS_TO_CACHE = ['/'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        ASSETS_TO_CACHE.map((url) => 
          // cache:'reload' skips the HTTP/edge cache so a new version never precaches stale files
          cache.add(new Request(url, { cache: 'reload' })).catch((err) => console.warn('Cache add skipped for:', url, err))
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) return caches.delete(key);
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Only handle hosts this worker may fetch (sw.js CSP connect-src). Any other host (Google Fonts, ads,
// analytics) goes straight to the browser: a fetch() here would be blocked and answered with our 504.
const SW_HOSTS = [self.location.hostname, 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net'];
// A page never opened before cannot load offline. Say so, instead of showing the home page under its address.
function offlinePage() {
  return new Response('<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>You are offline | TabKit Tools</title><body style="font:16px/1.6 system-ui,sans-serif;max-width:34rem;margin:15vh auto;padding:0 1rem"><h1 style="font-size:1.5rem">You are offline</h1><p>This page has not been opened in this browser yet, so it needs a connection. Tools you have used before still work.</p><p><a href="/">Open the home page</a></p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
const NEVER_CACHE = ['/ads.txt', '/robots.txt', '/sitemap.xml'];
function isCacheable(url) {
  const u = new URL(url);
  return u.protocol.startsWith('http') && SW_HOSTS.includes(u.hostname) && !NEVER_CACHE.includes(u.pathname);
}

// First visit: the page sends the files it loaded before this worker took control (see utils.js).
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'cache-page' || !Array.isArray(event.data.urls)) return;
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => Promise.allSettled(
    [...new Set(event.data.urls)].filter(isCacheable).map(async (url) => (await cache.match(url)) || cache.add(url))
  )));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith('http')) return;
  if (!isCacheable(event.request.url)) return;

  // Page navigations: network first (fresh HTML after a deploy), cache only as the offline fallback.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return networkResponse;
      }).catch(async () => {
        return (await caches.match(event.request)) || (await caches.match(event.request, { ignoreSearch: true })) || offlinePage();
      })
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        // Revalidate in the background; 'no-cache' forces a conditional request instead of trusting max-age
        fetch(event.request, { cache: 'no-cache' }).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && (networkResponse.type === 'basic' || networkResponse.type === 'cors')) {
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse)).catch(() => {});
          }
        }).catch(() => {});
        return cachedResponse;
      }

      return fetch(event.request).then((networkResponse) => {
        // Cache 200 OK responses (both same-origin basic and CDN cors)
        if (networkResponse && networkResponse.status === 200 && (networkResponse.type === 'basic' || networkResponse.type === 'cors')) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache)).catch(() => {});
        }
        return networkResponse;
      }).catch(async () => {
        if (event.request.mode === 'navigate') {
          return (await caches.match('/')) || (await caches.match('/index.html')) || new Response('Offline', { status: 504 });
        }
        return new Response('Offline', { status: 504 });
      });
    })
  );
});