/**
 * UniConnect Progressive Web App Service Worker
 * Version: 1.0.0
 * 
 * Safety Rules:
 * - Only handles GET requests.
 * - Same-origin only: never intercepts or caches third-party or backend API requests.
 * - Never caches authentication, tokens, OTPs, or user mutation requests.
 * - Network-first for navigation requests to ensure online users always see the latest bundle.
 * - Offline fallback to /offline.html when network is unreachable.
 * - Cache-first for versioned, content-hashed static assets (/_expo/static/*).
 */

const CACHE_NAME = 'uniconnect-pwa-v1';

const PRECACHE_URLS = [
  '/offline.html',
  '/manifest.json',
  '/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
            return null;
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Rule 1: Never intercept non-GET requests (POST, PUT, DELETE, etc.)
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  // Rule 2: Never intercept third-party or cross-origin requests (e.g. Railway backend, CDN)
  if (url.origin !== self.location.origin) {
    return;
  }

  // Rule 3: Never intercept API endpoints or sensitive auth operations
  const path = url.pathname.toLowerCase();
  if (
    path.startsWith('/api/') ||
    path.includes('/auth') ||
    path.includes('/otp') ||
    path.includes('/token') ||
    path.includes('/session')
  ) {
    return;
  }

  // Navigation requests: Network-First with offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .catch(async () => {
          const cachedOffline = await caches.match('/offline.html');
          if (cachedOffline) {
            return cachedOffline;
          }
          return new Response('Network error. You are offline.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain' },
          });
        })
    );
    return;
  }

  // Static hashed assets: Cache-First with network fallback
  const isHashedAsset =
    path.startsWith('/_expo/static/') ||
    path.startsWith('/icons/') ||
    path.startsWith('/assets/');

  if (isHashedAsset) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseToCache);
            });
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // Other same-origin assets: Network-First with cache fallback
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => caches.match(request))
  );
});
