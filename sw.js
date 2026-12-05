const CACHE_NAME = 'tabkit-v38';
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

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith('http')) return;
  const reqUrl = new URL(event.request.url);
  // Only handle hosts this worker may fetch (sw.js CSP connect-src). Any other host (Google Fonts, ads,
  // analytics) goes straight to the browser: a fetch() here would be blocked and answered with our 504.
  const SW_HOSTS = [self.location.hostname, 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net'];
  if (!SW_HOSTS.includes(reqUrl.hostname)) return;
  if (
    reqUrl.pathname === '/ads.txt' ||
    reqUrl.pathname === '/robots.txt' ||
    reqUrl.pathname === '/sitemap.xml' ||
    reqUrl.hostname.includes('cloudflareinsights.com') ||
    reqUrl.hostname.includes('googlesyndication.com') ||
    reqUrl.hostname.includes('doubleclick.net') ||
    reqUrl.hostname.includes('adtrafficquality.google')
  ) {
    return;
  }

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
        return (await caches.match(event.request)) || (await caches.match('/')) || (await caches.match('/index.html')) || new Response('Offline', { status: 504 });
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